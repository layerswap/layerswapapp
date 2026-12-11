import type { IncomingHttpHeaders } from 'node:http'
import { userAgentFromString } from 'next/server'

/** Older clients send their own browser metadata. Fill the same field for newer clients. */
export function withBrowserMetadata(meta: Record<string, unknown>, headers: IncomingHttpHeaders) {
    const userAgent = headers['user-agent']
    if (meta.browser || !userAgent) return meta

    const { browser, os } = userAgentFromString(userAgent)
    // Brave uses Chrome's user agent and identifies itself in the low-entropy client hints.
    const brands = headers['sec-ch-ua']
    const brave = typeof brands === 'string' && /(?:^|,)\s*"Brave"\s*;\s*v="([\d.]+)"/.exec(brands)
    return {
        ...meta,
        browser: {
            name: brave ? 'Brave' : browser.name ?? 'unknown',
            version: brave ? brave[1] : browser.version,
            os: [os.name, os.version].filter(Boolean).join(' ') || undefined,
        },
    }
}
