import { createHash } from 'node:crypto'
import { getCache } from '@vercel/functions'

const host = 'layerswap.io'
const minIntervalMs = 5 * 60 * 1000
const pending = new Set<string>()
type Submission = { fingerprint: string; submittedAt: number }

export async function notifyIndexNow(slug: string, pageProps: object) {
    const key = process.env.INDEXNOW_KEY?.trim()
    if (process.env.VERCEL_ENV !== 'production' || !key || pending.has(slug)) {
        return
    }

    pending.add(slug)
    try {
        // ISR can rerun every minute, often on a different function instance.
        const cache = getCache({ namespace: 'indexnow' })
        const last = await cache.get(slug) as Submission | null
        const fingerprint = createHash('sha256').update(JSON.stringify(pageProps)).digest('hex')
        if (last && (last.fingerprint === fingerprint || Date.now() - last.submittedAt < minIntervalMs)) {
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
            return
        }

        await cache.set(slug, { fingerprint, submittedAt: Date.now() })
    } catch {
        // Discovery failures must never invalidate a good page. Retry on the next refresh.
        console.warn('IndexNow notification failed for network page', slug)
    } finally {
        pending.delete(slug)
    }
}
