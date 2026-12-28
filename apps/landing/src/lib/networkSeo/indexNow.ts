import { createHash } from 'node:crypto'
import { BlobPreconditionFailedError, get, put } from '@vercel/blob'
import { getCache } from '@vercel/functions'

type SubmissionState = { nextAllowedAt: number; fingerprint: string | null }
type HostDeadline = { deadline: number; etag?: string }

const host = 'layerswap.io'
const deadlinePath = `indexnow/${host}.txt`
let localDeadline = 0
const minIntervalMs = 5 * 60 * 1000
const pending = new Set<string>()
const localPages = new Map<string, SubmissionState>()
const cache = getCache({ namespace: 'indexnow' })

// Read from origin so a new instance sees a completed write immediately.
async function readHostDeadline(signal: AbortSignal): Promise<HostDeadline> {
    const result = await get(deadlinePath, {
        access: 'private',
        storeId: process.env.INDEXNOW_STORE_ID,
        useCache: false,
        abortSignal: signal,
    })
    if (!result) {
        return { deadline: 0 }
    }
    const deadline = Number(await new Response(result.stream).text())
    if (!result.blob.etag || !Number.isSafeInteger(deadline) || deadline <= 0) {
        throw new Error('Invalid IndexNow host deadline')
    }
    localDeadline = Math.max(localDeadline, deadline)
    return { deadline, etag: result.blob.etag }
}

async function extendHostDeadline(deadline: number, current: HostDeadline) {
    localDeadline = Math.max(localDeadline, deadline)
    const signal = AbortSignal.timeout(3000)
    while (current.deadline < deadline) {
        try {
            // Create only if absent. For updates, the version read before the POST must still match.
            await put(deadlinePath, String(deadline), {
                access: 'private',
                storeId: process.env.INDEXNOW_STORE_ID,
                abortSignal: signal,
                addRandomSuffix: false,
                allowOverwrite: Boolean(current.etag),
                ifMatch: current.etag,
            })
            return
        } catch (error) {
            // A competing first create can also fail without a precondition error.
            if (current.etag && !(error instanceof BlobPreconditionFailedError)) {
                throw error
            }
            current = await readHostDeadline(signal)
            if (!current.etag) {
                throw error
            }
        }
    }
}

async function readPageState(slug: string) {
    try {
        // A failed cache read can look like a miss, and a dropped write can leave stale data.
        const shared = await cache.get(slug) as SubmissionState | null
        const local = localPages.get(slug)
        if (shared && (!local || shared.nextAllowedAt > local.nextAllowedAt)) {
            localPages.set(slug, shared)
            return shared
        }
    } catch {
        console.warn('IndexNow cache read failed', slug)
    }
    return localPages.get(slug)
}

async function savePageState(slug: string, state: SubmissionState) {
    localPages.set(slug, state)
    try {
        await cache.set(slug, state)
    } catch {
        console.warn('IndexNow cache write failed', slug)
    }
}

function nextAllowedAt(response: Response) {
    const now = Date.now()
    const minimum = now + minIntervalMs
    const retryAfter = response.status === 429 ? response.headers.get('Retry-After')?.trim() : null
    if (!retryAfter) {
        return minimum
    }

    const retryAt = /^\d+$/.test(retryAfter) ? now + Number(retryAfter) * 1000 : Date.parse(retryAfter)
    return Number.isSafeInteger(retryAt) ? Math.max(minimum, retryAt) : minimum
}

export async function notifyIndexNow(slug: string, pageProps: object) {
    const key = process.env.INDEXNOW_KEY?.trim()
    if (process.env.VERCEL_ENV !== 'production' || !key || pending.has(slug) || Date.now() < localDeadline) {
        return
    }
    if (!process.env.INDEXNOW_STORE_ID) {
        console.warn('Skipping IndexNow submission because INDEXNOW_STORE_ID is missing')
        return
    }

    pending.add(slug)
    try {
        const last = await readPageState(slug)
        if (last && Date.now() < last.nextAllowedAt) {
            return
        }
        const fingerprint = createHash('sha256').update(JSON.stringify(pageProps)).digest('hex')
        if (last?.fingerprint === fingerprint) {
            return
        }

        const hostLimit = await readHostDeadline(AbortSignal.timeout(3000))
        if (Date.now() < localDeadline) {
            return
        }

        const url = `https://${host}/transfer/${slug}`
        const response = await fetch('https://api.indexnow.org/indexnow', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: JSON.stringify({ host, key, urlList: [url] }),
            signal: AbortSignal.timeout(3000),
        })
        if (!response.ok) {
            console.warn('IndexNow rejected network page', slug, response.status)
            if (response.status < 400 || response.status >= 500) {
                return
            }
        }

        // A rejection delays the next attempt without marking the rejected content as accepted.
        const deadline = nextAllowedAt(response)
        const pageState = {
            fingerprint: response.ok ? fingerprint : last?.fingerprint ?? null,
            nextAllowedAt: deadline,
        }
        const writes = [savePageState(slug, pageState)]
        if (response.status === 429) {
            writes.push(extendHostDeadline(deadline, hostLimit))
        }
        await Promise.all(writes)
    } catch {
        // Discovery failures must never invalidate a good page. Retry on the next refresh.
        console.warn('IndexNow notification failed for network page', slug)
    } finally {
        pending.delete(slug)
    }
}
