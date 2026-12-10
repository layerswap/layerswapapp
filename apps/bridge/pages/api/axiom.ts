import { Buffer } from 'node:buffer'
import { isIP } from 'node:net'
import type { NextApiRequest, NextApiResponse } from 'next'
import { isAxiomIngestionEnabled, resolveAxiomIngestionTarget } from '../../lib/axiom-config.cjs'

export const config = { api: { bodyParser: { sizeLimit: '5mb' } } }

const MAX_BATCH_RECORDS = 1000
const MAX_BATCH_BYTES = 5 * 1024 * 1024
const BUDGET_WINDOW_MS = 60_000
const INSTANCE_LIMIT = { batches: 1200, records: 12_000, bytes: 24 * 1024 * 1024 }
const SOURCE_LIMIT = { batches: 120, records: 2000, bytes: 6 * 1024 * 1024 }
const MAX_EVENT_AGE_MS = 24 * 60 * 60 * 1000
const MAX_EVENT_CLOCK_SKEW_MS = 5 * 60 * 1000

type Budget = { batches: number; records: number; bytes: number }
const emptyBudget = (): Budget => ({ batches: 0, records: 0, bytes: 0 })
const sources = new Map<string, Budget>()
let instanceBudget = emptyBudget()
let resetsAt = 0

function sourceNetwork(req: NextApiRequest): string {
    // The Vercel edge supplies this header. Self-hosted instances use the socket peer.
    const edgeAddress = process.env.VERCEL === '1' ? req.headers['x-vercel-forwarded-for'] : undefined
    const address = typeof edgeAddress === 'string' && isIP(edgeAddress)
        ? edgeAddress
        : req.socket?.remoteAddress || ''
    const family = isIP(address)
    if (family === 4) return address
    if (family !== 6) return 'unknown'

    // Normalize IPv6 spellings and group addresses on the same /64.
    const normalized = new URL(`http://[${address.split('%')[0]}]`).hostname.slice(1, -1)
    const [left, right] = normalized.split('::')
    const head = left ? left.split(':') : []
    const tail = right ? right.split(':') : []
    const groups = right === undefined ? head : [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail]
    if (groups.slice(0, 5).every(group => parseInt(group, 16) === 0) && parseInt(groups[5], 16) === 0xffff) {
        const high = parseInt(groups[6], 16)
        const low = parseInt(groups[7], 16)
        return [high >> 8, high & 255, low >> 8, low & 255].join('.')
    }
    return groups.slice(0, 4).map(group => parseInt(group, 16).toString(16)).join(':') + '::/64'
}

function canReserve(budget: Budget, limit: Budget, records: number, bytes: number): boolean {
    return budget.batches < limit.batches
        && budget.records + records <= limit.records
        && budget.bytes + bytes <= limit.bytes
}

function reserveIngestion(source: string, records: number, bytes: number): number {
    const now = Date.now()
    if (now >= resetsAt) {
        resetsAt = now + BUDGET_WINDOW_MS
        instanceBudget = emptyBudget()
        sources.clear()
    }
    const sourceBudget = sources.get(source) ?? emptyBudget()
    if (!canReserve(sourceBudget, SOURCE_LIMIT, records, bytes)
        || !canReserve(instanceBudget, INSTANCE_LIMIT, records, bytes)) {
        return Math.ceil((resetsAt - now) / 1000)
    }
    for (const budget of [sourceBudget, instanceBudget]) {
        budget.batches += 1
        budget.records += records
        budget.bytes += bytes
    }
    // Only accepted requests allocate a bucket, so the instance cap also bounds this map.
    sources.set(source, sourceBudget)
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
    const retryAfter = reserveIngestion(sourceNetwork(req), records.length, outputBytes)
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
            const throttled = upstream.status === 429 || upstream.status === 430
            const upstreamRetryAfter = upstream.headers.get('Retry-After')
            if (throttled && upstreamRetryAfter) res.setHeader('Retry-After', upstreamRetryAfter)
            res.status(throttled ? 429 : 502).json({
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
