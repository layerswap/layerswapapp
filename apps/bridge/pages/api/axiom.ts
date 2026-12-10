import { Buffer } from 'node:buffer'
import type { NextApiRequest, NextApiResponse } from 'next'
import { isAxiomIngestionEnabled, resolveAxiomIngestionTarget } from '../../lib/axiom-config.cjs'

export const config = { api: { bodyParser: { sizeLimit: '5mb' } } }

const MAX_BATCH_RECORDS = 1000
const MAX_BATCH_BYTES = 5 * 1024 * 1024
const BUDGET_WINDOW_MS = 60_000
const MAX_BATCHES_PER_WINDOW = 1200
const MAX_RECORDS_PER_WINDOW = 12_000
const MAX_BYTES_PER_WINDOW = 24 * 1024 * 1024
const MAX_EVENT_AGE_MS = 24 * 60 * 60 * 1000
const MAX_EVENT_CLOCK_SKEW_MS = 5 * 60 * 1000

// Per-instance limits cover all callers, including traffic through the public reverse proxy.
let budget = { resetsAt: 0, batches: 0, records: 0, bytes: 0 }

function reserveIngestion(records: number, bytes: number): number {
    const now = Date.now()
    if (now >= budget.resetsAt) {
        budget = { resetsAt: now + BUDGET_WINDOW_MS, batches: 0, records: 0, bytes: 0 }
    }
    if (budget.batches >= MAX_BATCHES_PER_WINDOW
        || budget.records + records > MAX_RECORDS_PER_WINDOW
        || budget.bytes + bytes > MAX_BYTES_PER_WINDOW) {
        return Math.ceil((budget.resetsAt - now) / 1000)
    }
    budget.batches += 1
    budget.records += records
    budget.bytes += bytes
    return 0
}

const signalTypes = {
    logs: 'log',
    events: 'event',
    exceptions: 'exception',
    measurements: 'measurement',
} as const

// Axiom expands nested objects into columns. Keep query dimensions bounded and
// store full diagnostic envelopes as JSON strings, never as a second field tree.
const QUERY_ATTRIBUTES = [
    'step', 'stage', 'outcome', 'reason_code', 'error_code', 'occurrence_id',
    'sequence', 'attempt', 'journey_duration_ms', 'previous_step_duration_ms',
    'operation', 'operation_id', 'duration_ms', 'http_status', 'flow_id',
    'source_network', 'destination_network', 'source_token', 'destination_token',
    'deposit_method', 'requested_amount', 'amount_mode', 'provider', 'status',
    'phase', 'action', 'path', 'wallet_balance', 'wallet_balance_network',
    'wallet_balance_token', 'wallet_balance_timestamp',
] as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)

// These fields are outside QUERY_ATTRIBUTES, but must not create nested columns either.
function queryString(value: unknown): string | undefined {
    return typeof value === 'string' && value.length <= 256 ? value : undefined
}

function eventTime(value: unknown, receivedAt: number): string {
    const timestamp = typeof value === 'string' && value.length <= 64 ? Date.parse(value) : NaN
    const withinWindow = timestamp >= receivedAt - MAX_EVENT_AGE_MS
        && timestamp <= receivedAt + MAX_EVENT_CLOCK_SKEW_MS
    return new Date(withinWindow ? timestamp : receivedAt).toISOString()
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
    res.setHeader('Cache-Control', 'no-store')
    if (!isAxiomIngestionEnabled(process.env)) {
        res.status(404).end()
        return
    }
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

    const target = resolveAxiomIngestionTarget(process.env)
    if (!target) {
        res.status(503).json({ error: 'Axiom is not configured' })
        return
    }
    const { token, dataset, edge } = target

    const body: unknown = req.body
    if (!isRecord(body) || !isRecord(body.meta)) {
        res.status(400).end()
        return
    }
    const receivedAtMs = Date.now()
    const receivedAt = new Date(receivedAtMs).toISOString()
    const session = isRecord(body.meta.session) ? body.meta.session : {}
    const context = isRecord(session.attributes) ? session.attributes : {}
    const metaJson = JSON.stringify(body.meta)
    const records: string[] = []
    let outputBytes = 1 // Array brackets and delimiters are included in the upstream byte budget.
    // Metadata is repeated per record, so the request size does not bound output.
    const addRecord = (type: string, payload: Record<string, unknown>): boolean => {
        if (records.length >= MAX_BATCH_RECORDS) return false
        const attributes = isRecord(payload.attributes) ? payload.attributes : {}
        const dimensions: Record<string, string | number | boolean> = {}
        for (const key of QUERY_ATTRIBUTES) {
            const value = attributes[key]
            if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) {
                dimensions[key] = value
            } else {
                const bounded = queryString(value)
                if (bounded !== undefined) dimensions[key] = bounded
            }
        }
        const record = JSON.stringify({
            ...dimensions,
            journey_id: queryString(attributes.journey_id ?? context.journey_id),
            swap_id: queryString(attributes.swap_id ?? context.swap_id),
            _time: eventTime(payload.timestamp, receivedAtMs), received_at: receivedAt, type,
            name: queryString(payload.name), session_id: queryString(session.id),
            payload_json: JSON.stringify(payload), meta_json: metaJson,
        })
        outputBytes += Buffer.byteLength(record, 'utf8') + 1
        if (outputBytes > MAX_BATCH_BYTES) return false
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
    if (body.traces !== undefined) {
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

    // Reserve capacity before the network call so concurrent requests and failed deliveries count.
    const retryAfter = reserveIngestion(records.length, outputBytes)
    if (retryAfter) {
        res.setHeader('Retry-After', String(retryAfter))
        res.status(429).end()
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
