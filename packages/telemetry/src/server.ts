import { Buffer } from 'node:buffer'
import type { NextApiRequest, NextApiResponse } from 'next'
import type { IncomingHttpHeaders } from 'node:http'

const { userAgentFromString } = require('next/server') as typeof import('next/server')

const MAX_BATCH_RECORDS = 1000
const MAX_BATCH_BYTES = 5 * 1024 * 1024

const signalTypes = {
    logs: 'log',
    events: 'event',
    exceptions: 'exception',
    measurements: 'measurement',
} as const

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

/** Queryable columns for `browser_experience`, `app_interaction` and `app_operation`. */
export const APP_QUERY_ATTRIBUTES = [
    'step', 'route', 'action', 'operation', 'operation_id', 'outcome', 'reason_code',
    'duration_ms', 'http_status', 'active_ms',
] as const

interface CollectorOptions {
    queryAttributes?: readonly string[]
    allowTraces?: boolean
    /** Largest body sent to Axiom for one request. Metadata is copied onto every record. */
    maxOutputBytes?: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)

// These fields are outside the app query attributes, but must not create nested columns either.
function queryString(value: unknown): string | undefined {
    return typeof value === 'string' && value.length <= 256 ? value : undefined
}

export function createAxiomHandler(options: CollectorOptions = {}) {
    const maxOutputBytes = options.maxOutputBytes ?? MAX_BATCH_BYTES
    return async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
        res.setHeader('Cache-Control', 'no-store')
        if (req.method !== 'POST') {
            res.setHeader('Allow', 'POST')
            res.status(405).end()
            return
        }

        // The browser posts JSON from this app; do not accept writes from other sites.
        if (req.headers['sec-fetch-site'] === 'cross-site') {
            res.status(403).end()
            return
        }
        // The public /app reverse proxy can replace Host with the upstream host.
        // Browsers set Sec-Fetch-Site themselves; same-origin requests remain valid
        // across that proxy without trusting arbitrary forwarded host headers.
        if (req.headers.origin && req.headers['sec-fetch-site'] !== 'same-origin') {
            try {
                if (new URL(req.headers.origin).host !== req.headers.host) {
                    res.status(403).end()
                    return
                }
            }
            catch {
                res.status(403).end()
                return
            }
        }
        if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
            res.status(415).end()
            return
        }

        const token = process.env.AXIOM_TOKEN
        const dataset = process.env.AXIOM_DATASET
        const edge = process.env.AXIOM_EDGE || 'https://us-east-1.aws.edge.axiom.co'
        if (!token || !dataset || !['https://us-east-1.aws.edge.axiom.co', 'https://eu-central-1.aws.edge.axiom.co'].includes(edge)) {
            res.status(503).json({ error: 'Axiom is not configured' })
            return
        }

        const body: unknown = req.body
        if (!isRecord(body) || !isRecord(body.meta)) {
            res.status(400).end()
            return
        }
        const receivedAt = new Date().toISOString()
        const metaJson = JSON.stringify(withBrowserMetadata(body.meta, req.headers))
        const records: string[] = []
        let outputBytes = 0
        // Metadata is repeated per record, so the request size does not bound output.
        const addRecord = (type: string, payload: Record<string, unknown>): boolean => {
            if (records.length >= MAX_BATCH_RECORDS) return false
            const session = isRecord(body.meta) && isRecord(body.meta.session) ? body.meta.session : {}
            const attributes = isRecord(payload.attributes) ? payload.attributes : {}
            const context = isRecord(session.attributes) ? session.attributes : {}
            const dimensions: Record<string, string | number | boolean> = {}
            for (const key of options.queryAttributes ?? []) {
                const value = attributes[key]
                if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
                    dimensions[key] = value
                }
            }
            const timestamp = typeof payload.timestamp === 'string' && Number.isFinite(Date.parse(payload.timestamp))
                ? payload.timestamp : receivedAt
            const record = JSON.stringify({
                ...dimensions,
                journey_id: queryString(attributes.journey_id ?? context.journey_id),
                swap_id: queryString(attributes.swap_id ?? context.swap_id),
                _time: timestamp, received_at: receivedAt, type,
                name: queryString(payload.name), session_id: queryString(session.id),
                payload_json: JSON.stringify(payload), meta_json: metaJson,
            })
            outputBytes += Buffer.byteLength(record, 'utf8') + 1
            if (outputBytes > maxOutputBytes) return false
            records.push(record)
            return true
        }
        for (const [key, type] of Object.entries(signalTypes)) {
            const signals = body[key]
            if (signals === undefined) continue
            if (!Array.isArray(signals)) {
                res.status(400).end()
                return
            }
            if (records.length + signals.length > MAX_BATCH_RECORDS) {
                res.status(413).end()
                return
            }
            for (const payload of signals) {
                if (!isRecord(payload)) {
                    res.status(400).end()
                    return
                }
                if (!addRecord(type, payload)) {
                    res.status(413).end()
                    return
                }
            }
        }
        if (options.allowTraces && body.traces !== undefined) {
            if (!isRecord(body.traces)) {
                res.status(400).end()
                return
            }
            if (!addRecord('trace', body.traces)) {
                res.status(413).end()
                return
            }
        }
        if (!records.length) {
            res.status(400).end()
            return
        }

        try {
            const upstream = await fetch(`${edge}/v1/ingest/${encodeURIComponent(dataset)}`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: `[${records.join(',')}]`,
                signal: AbortSignal.timeout(10_000),
                redirect: 'error',
            })
            if (!upstream.ok) {
                const rejection = await upstream.json().catch(() => ({}))
                const columnLimit = typeof rejection.message === 'string' && rejection.message.includes('column limit')
                console.error('[Axiom] Upstream rejected telemetry', { status: upstream.status, records: records.length, columnLimit })
                res.status(upstream.status === 429 || upstream.status === 430 ? 429 : 502).json({
                    error: 'Axiom rejected telemetry', upstream_status: upstream.status,
                    reason: columnLimit ? 'dataset_column_limit' : 'upstream_rejection',
                })
                return
            }
            const result = await upstream.json()
            if (result.failed !== 0 || result.ingested !== records.length) {
                console.error('[Axiom] Incomplete ingestion', { ingested: result.ingested, failed: result.failed, expected: records.length })
                res.status(502).json({ error: 'Axiom did not accept the complete batch', ingested: result.ingested, failed: result.failed })
                return
            }
            res.status(204).end()
        }
        catch (error) {
            // Never log payloads, credentials, upstream bodies, or error messages with URLs.
            const failure = error instanceof Error ? error.name : 'UnknownError'
            console.error('[Axiom] Ingestion connection or response failed', { failure })
            res.status(502).json({ error: 'Axiom ingestion connection or response failed', failure })
        }
    }
}
