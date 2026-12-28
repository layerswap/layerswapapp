import { createHash } from 'node:crypto'
import { getCache } from '@vercel/functions'

type SubmissionState = { nextAllowedAt: number; fingerprint?: string | null }

const host = 'layerswap.io'
const hostKey = `host:${host}`
const minIntervalMs = 5 * 60 * 1000
const pending = new Set<string>()
const localState = new Map<string, SubmissionState>()
const cache = getCache({ namespace: 'indexnow' })

function rememberDeadline(scope: string, state: SubmissionState) {
    const local = localState.get(scope)
    if (!local || state.nextAllowedAt > local.nextAllowedAt) {
        localState.set(scope, state)
    }
}

async function refreshState(scope: string) {
    try {
        // A failed cache read can look like a miss, and a dropped write can leave stale data.
        const shared = await cache.get(scope) as SubmissionState | null
        if (shared) {
            rememberDeadline(scope, shared)
        }
        return shared
    } catch {
        console.warn('IndexNow cache read failed', scope)
        return null
    }
}

async function saveState(scope: string, state: SubmissionState) {
    // Pause this instance before any cache I/O. Only a shared deadline can confirm publication.
    rememberDeadline(scope, state)
    const shared = scope === hostKey ? await refreshState(hostKey) : null
    const latest = localState.get(scope) ?? state
    if (shared && shared.nextAllowedAt >= latest.nextAllowedAt) {
        return
    }
    try {
        await cache.set(scope, latest)
    } catch {
        console.warn('IndexNow cache write failed', scope)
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
        await refreshState(slug)
        const last = localState.get(slug)
        if (last && Date.now() < last.nextAllowedAt) {
            return
        }
        const fingerprint = createHash('sha256').update(JSON.stringify(pageProps)).digest('hex')
        if (last?.fingerprint === fingerprint) {
            return
        }

        await refreshState(hostKey)
        const hostLimit = localState.get(hostKey)
        if (hostLimit && Date.now() < hostLimit.nextAllowedAt) {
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
        const writes = [saveState(slug, pageState)]
        if (response.status === 429) {
            writes.push(saveState(hostKey, { nextAllowedAt: deadline }))
        }
        await Promise.all(writes)
    } catch {
        // Discovery failures must never invalidate a good page. Retry on the next refresh.
        console.warn('IndexNow notification failed for network page', slug)
    } finally {
        pending.delete(slug)
    }
}
