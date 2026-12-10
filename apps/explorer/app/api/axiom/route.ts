import { Buffer } from 'node:buffer'

export const runtime = 'nodejs'

const MAX_BATCH_RECORDS = 1000
const MAX_BATCH_BYTES = 5 * 1024 * 1024

const signalTypes = {
    logs: 'log',
    events: 'event',
    exceptions: 'exception',
    measurements: 'measurement',
} as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value)

function queryString(value: unknown): string | undefined {
    return typeof value === 'string' && value.length <= 256 ? value : undefined
}

function respond(status: number, body?: Record<string, unknown>): Response {
    const headers = { 'Cache-Control': 'no-store' }
    return body ? Response.json(body, { status, headers }) : new Response(null, { status, headers })
}

export async function POST(request: Request): Promise<Response> {
    const fetchSite = request.headers.get('sec-fetch-site')
    if (fetchSite === 'cross-site') {
        return respond(403)
    }

    // Same-origin browser requests remain valid when the public proxy rewrites Host.
    const origin = request.headers.get('origin')
    if (origin && fetchSite !== 'same-origin') {
        try {
            if (new URL(origin).host !== request.headers.get('host')) {
                return respond(403)
            }
        }
        catch {
            return respond(403)
        }
    }
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
        return respond(415)
    }

    const token = process.env.AXIOM_TOKEN
    const dataset = process.env.AXIOM_DATASET
    const edge = process.env.AXIOM_EDGE || 'https://us-east-1.aws.edge.axiom.co'
    if (!token || !dataset || !['https://us-east-1.aws.edge.axiom.co', 'https://eu-central-1.aws.edge.axiom.co'].includes(edge)) {
        return respond(503, { error: 'Axiom is not configured' })
    }

    let body: unknown
    try {
        // App Router has no Pages Router bodyParser limit, so bound the stream here.
        const reader = request.body?.getReader()
        if (!reader) {
            return respond(400)
        }
        const chunks: Uint8Array[] = []
        let inputBytes = 0
        while (true) {
            const { done, value } = await reader.read()
            if (done) {
                break
            }
            inputBytes += value.byteLength
            if (inputBytes > MAX_BATCH_BYTES) {
                await reader.cancel()
                return respond(413)
            }
            chunks.push(value)
        }
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    }
    catch {
        return respond(400)
    }
    if (!isRecord(body) || !isRecord(body.meta)) {
        return respond(400)
    }

    const receivedAt = new Date().toISOString()
    const session = isRecord(body.meta.session) ? body.meta.session : {}
    const records: string[] = []
    let outputBytes = 0
    // Repeated metadata can make the output larger than the original request.
    const addRecord = (type: string, payload: Record<string, unknown>): boolean => {
        if (records.length >= MAX_BATCH_RECORDS) {
            return false
        }
        const timestamp = typeof payload.timestamp === 'string' && Number.isFinite(Date.parse(payload.timestamp))
            ? payload.timestamp : receivedAt
        // Store complete Faro envelopes as strings to keep Axiom's columns bounded.
        const record = JSON.stringify({
            _time: timestamp, received_at: receivedAt, type,
            name: queryString(payload.name), session_id: queryString(session.id),
            payload_json: JSON.stringify(payload), meta_json: JSON.stringify(body.meta),
        })
        outputBytes += Buffer.byteLength(record, 'utf8') + 1
        if (outputBytes > MAX_BATCH_BYTES) {
            return false
        }
        records.push(record)
        return true
    }

    for (const [key, type] of Object.entries(signalTypes)) {
        const signals = body[key]
        if (signals === undefined) {
            continue
        }
        if (!Array.isArray(signals)) {
            return respond(400)
        }
        if (records.length + signals.length > MAX_BATCH_RECORDS) {
            return respond(413)
        }
        for (const payload of signals) {
            if (!isRecord(payload)) {
                return respond(400)
            }
            if (!addRecord(type, payload)) {
                return respond(413)
            }
        }
    }
    if (body.traces !== undefined) {
        if (!isRecord(body.traces)) {
            return respond(400)
        }
        if (!addRecord('trace', body.traces)) {
            return respond(413)
        }
    }
    if (!records.length) {
        return respond(400)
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
            return respond(upstream.status === 429 || upstream.status === 430 ? 429 : 502, {
                error: 'Axiom rejected telemetry', upstream_status: upstream.status,
                reason: columnLimit ? 'dataset_column_limit' : 'upstream_rejection',
            })
        }
        const result = await upstream.json()
        if (result.failed !== 0 || result.ingested !== records.length) {
            console.error('[Axiom] Incomplete ingestion', { ingested: result.ingested, failed: result.failed, expected: records.length })
            return respond(502, { error: 'Axiom did not accept the complete batch', ingested: result.ingested, failed: result.failed })
        }
        return respond(204)
    }
    catch (error) {
        // Keep payloads, credentials, upstream bodies and URLs out of server logs.
        const failure = error instanceof Error ? error.name : 'UnknownError'
        console.error('[Axiom] Ingestion connection or response failed', { failure })
        return respond(502, { error: 'Axiom ingestion connection or response failed', failure })
    }
}
