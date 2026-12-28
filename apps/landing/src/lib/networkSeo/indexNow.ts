import { createHash } from 'node:crypto'
import { getCache } from '@vercel/functions'

type Submission = { fingerprint: string | null; nextAllowedAt: number }

const host = 'layerswap.io'
const minIntervalMs = 5 * 60 * 1000
const pending = new Set<string>()
const localSubmissions = new Map<string, Submission>()
const cache = getCache({ namespace: 'indexnow' })

async function lastSubmission(slug: string) {
    const local = localSubmissions.get(slug)
    try {
        // A failed cache read can look like a miss, and a dropped write can leave stale data.
        const shared = await cache.get(slug) as Submission | null
        if (shared && (!local || shared.nextAllowedAt > local.nextAllowedAt)) {
            localSubmissions.set(slug, shared)
            return shared
        }
    } catch {
        console.warn('IndexNow cache read failed for network page', slug)
    }
    return local
}

async function rememberSubmission(slug: string, submission: Submission) {
    localSubmissions.set(slug, submission)
    try {
        await cache.set(slug, submission)
    } catch {
        console.warn('IndexNow cache write failed for network page', slug)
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
    if (process.env.VERCEL_ENV !== 'production' || !key || pending.has(slug)) {
        return
    }

    pending.add(slug)
    try {
        const last = await lastSubmission(slug)
        if (last && Date.now() < last.nextAllowedAt) {
            return
        }
        const fingerprint = createHash('sha256').update(JSON.stringify(pageProps)).digest('hex')
        if (last?.fingerprint === fingerprint) {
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
        await rememberSubmission(slug, {
            fingerprint: response.ok ? fingerprint : last?.fingerprint ?? null,
            nextAllowedAt: nextAllowedAt(response),
        })
    } catch {
        // Discovery failures must never invalidate a good page. Retry on the next refresh.
        console.warn('IndexNow notification failed for network page', slug)
    } finally {
        pending.delete(slug)
    }
}
