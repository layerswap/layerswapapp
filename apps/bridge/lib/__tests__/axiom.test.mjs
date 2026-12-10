import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const compiled = ts.transpileModule(readFileSync(new URL('../../pages/api/axiom.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const NOW = Date.parse('2026-10-26T12:01:00.000Z')

function harness(fetch, env = {}, clock = () => NOW) {
    const exports = {}
    const require = createRequire(new URL('../../pages/api/axiom.ts', import.meta.url))
    class TestDate extends Date {
        static now() { return clock() }
    }
    vm.runInNewContext(compiled, { exports, require, URL, AbortSignal, Date: TestDate, console: { error() {} },
        process: { env: { AXIOM_INGESTION_ENABLED: 'true', AXIOM_TOKEN: 'secret', AXIOM_DATASET: 'frontend', ...env } }, fetch })
    return async (body, overrides = {}) => {
        const res = { headers: {}, setHeader(name, value) { this.headers[name] = value }, status(code) { this.statusCode = code; return this }, end() {}, json(body) { this.body = body } }
        const { headers, ...request } = overrides
        await exports.default({
            method: 'POST',
            socket: { remoteAddress: '192.0.2.1' },
            headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json', ...headers },
            body,
            ...request,
        }, res)
        return res
    }
}
const batch = { meta: { session: { id: 'session-1', attributes: { journey_id: 'old', swap_id: 'swap-1' } } }, events: [
    { name: 'swap_lifecycle', timestamp: '2026-10-26T12:00:00.000Z', attributes: { journey_id: 'journey-1', step: 'swap_completed' } },
] }

test('credentials alone leave ingestion closed and an explicit off setting takes precedence', async () => {
    const unexpected = () => assert.fail('must not forward')
    assert.equal((await harness(unexpected, { AXIOM_INGESTION_ENABLED: undefined })(batch)).statusCode, 404)
    assert.equal((await harness(unexpected, {
        AXIOM_INGESTION_ENABLED: 'false', NEXT_PUBLIC_TELEMETRY_PROVIDER: 'axiom',
    })(batch)).statusCode, 404)
    const legacyOptIn = harness(async () => Response.json({ ingested: 1, failed: 0 }), {
        AXIOM_INGESTION_ENABLED: undefined, NEXT_PUBLIC_TELEMETRY_PROVIDER: 'axiom',
    })
    assert.equal((await legacyOptIn(batch)).statusCode, 204)
})

test('forwards correlated events to Axiom using server credentials and original timestamps', async () => {
    const post = harness(async (url, options) => {
        assert.equal(url, 'https://us-east-1.aws.edge.axiom.co/v1/ingest/frontend')
        assert.equal(options.headers.Authorization, 'Bearer secret')
        const [event] = JSON.parse(options.body)
        assert.equal(event.journey_id, 'journey-1')
        assert.equal(event.swap_id, 'swap-1')
        assert.equal(event.step, 'swap_completed')
        assert.equal(event._time, batch.events[0].timestamp)
        assert.equal(event.session_id, 'session-1')
        assert.deepEqual(JSON.parse(event.payload_json), batch.events[0])
        return Response.json({ ingested: 1, failed: 0 })
    })
    assert.equal((await post(batch)).statusCode, 204)
})
test('rejects unconfigured, cross-site, malformed and oversized batches before forwarding', async () => {
    const unexpected = () => assert.fail('must not forward')
    assert.equal((await harness(unexpected, { AXIOM_TOKEN: '' })(batch)).statusCode, 503)
    const post = harness(unexpected)
    assert.equal((await post(batch, { headers: { 'sec-fetch-site': 'cross-site' } })).statusCode, 403)
    assert.equal((await post({ meta: {}, events: [null] })).statusCode, 400)
    assert.equal((await post({ meta: {}, events: Array(1001).fill({}) })).statusCode, 413)
})

test('one source can exhaust only its own forwarding budget', async () => {
    let forwarded = 0
    let now = NOW
    const post = harness(async () => {
        forwarded += 1
        return Response.json({ ingested: 1, failed: 0 })
    }, {}, () => now)
    for (let i = 0; i < 120; i++) assert.equal((await post(batch)).statusCode, 204)

    now += 10_000
    const limited = await post(batch, {
        headers: { 'x-forwarded-for': '192.0.2.2', 'x-vercel-forwarded-for': '192.0.2.2' },
    })
    assert.equal(limited.statusCode, 429)
    assert.equal(limited.headers['Retry-After'], '50')
    assert.equal(forwarded, 120)
    assert.equal((await post(batch, { socket: { remoteAddress: '0:0:0:0:0:ffff:192.0.2.1' } })).statusCode, 429)
    assert.equal((await post(batch, { socket: { remoteAddress: '192.0.2.2' } })).statusCode, 204)

    now += 50_000
    assert.equal((await post(batch)).statusCode, 204)
    assert.equal(forwarded, 122)
})

test('groups Vercel-provided IPv6 addresses by network and isolates other networks', async () => {
    const post = harness(async () => Response.json({ ingested: 1, failed: 0 }), { VERCEL: '1' })
    const from = address => post(batch, { headers: { 'x-vercel-forwarded-for': address } })
    for (let i = 0; i < 120; i++) assert.equal((await from('2001:db8:0:1::1')).statusCode, 204)
    assert.equal((await from('2001:db8:0000:0001:abcd::2')).statusCode, 429)
    assert.equal((await from('2001:db8:0:2::1')).statusCode, 204)
})

test('caps records per source and retains the total per-instance budget', async () => {
    let forwarded = 0
    const post = harness(async () => {
        forwarded += 1
        return Response.json({ ingested: 1000, failed: 0 })
    })
    const largeBatch = { meta: {}, events: Array(1000).fill({ name: 'burst' }) }
    assert.equal((await post(largeBatch)).statusCode, 204)
    assert.equal((await post(largeBatch)).statusCode, 204)
    assert.equal((await post(largeBatch)).statusCode, 429)
    for (let i = 2; i <= 11; i++) {
        assert.equal((await post(largeBatch, { socket: { remoteAddress: `192.0.2.${i}` } })).statusCode, 204)
    }
    assert.equal((await post(largeBatch, { socket: { remoteAddress: '192.0.2.12' } })).statusCode, 429)
    assert.equal(forwarded, 12)
})

test('charges UTF-8 bytes of the forwarded envelope including repeated metadata', async () => {
    let forwarded = 0
    const post = harness(async () => {
        forwarded += 1
        return Response.json({ ingested: 4, failed: 0 })
    })
    const meta = { padding: 'é'.repeat(512 * 1024) }
    assert.equal((await post({ meta, events: Array(5).fill({}) })).statusCode, 413)
    const largeBatch = { meta, events: Array(4).fill({}) }
    assert.equal((await post(largeBatch)).statusCode, 204)
    assert.equal((await post(largeBatch)).statusCode, 429)
    for (let i = 2; i <= 5; i++) {
        assert.equal((await post(largeBatch, { socket: { remoteAddress: `192.0.2.${i}` } })).statusCode, 204)
    }
    assert.equal((await post(largeBatch, { socket: { remoteAddress: '192.0.2.6' } })).statusCode, 429)
    assert.equal(forwarded, 5)
})

test('uses server receipt time for out-of-window events and limits promoted field values', async () => {
    const post = harness(async (_url, options) => {
        const events = JSON.parse(options.body)
        assert.equal(events.length, 3)
        for (const event of events) {
            assert.equal(event._time, new Date(NOW).toISOString())
            assert.equal(event.received_at, new Date(NOW).toISOString())
            assert.equal(event.step, undefined)
            assert.equal(event.sequence, undefined)
            assert.equal(event.outcome, 'failed')
            assert.equal(JSON.parse(event.payload_json).attributes.step.length, 257)
        }
        return Response.json({ ingested: 3, failed: 0 })
    })
    const events = ['2026-10-27T00:00:00Z', '2026-10-24T00:00:00Z', 'invalid'].map(timestamp => ({
        timestamp, attributes: { step: 'x'.repeat(257), sequence: Infinity, outcome: 'failed' },
    }))
    assert.equal((await post({ meta: {}, events })).statusCode, 204)
})
test('reports upstream errors and partial ingestion without exposing upstream responses', async () => {
    for (const response of [Response.json({ failed: 1, ingested: 0 }), new Response('secret details', { status: 500 })]) {
        const res = await harness(async () => response)(batch)
        assert.equal(res.statusCode, 502)
        assert(!JSON.stringify(res).includes('secret'))
    }
    assert.equal((await harness(async () => { throw new Error('network') })(batch)).statusCode, 502)
})

test('relays the upstream Retry-After when Axiom throttles ingestion', async () => {
    const post = harness(async () => new Response(null, { status: 429, headers: { 'Retry-After': '10' } }))
    const response = await post(batch)
    assert.equal(response.statusCode, 429)
    assert.equal(response.headers['Retry-After'], '10')
})

test('ambient blocked state cannot label unrelated operations as blocked', async () => {
    const post = harness(async (_url, options) => {
        const [event] = JSON.parse(options.body)
        assert.equal(event.journey_id, 'journey-1')
        assert.equal(event.outcome, undefined)
        assert.equal(event.step, undefined)
        assert.equal(JSON.parse(event.meta_json).session.attributes.outcome, 'blocked')
        return Response.json({ ingested: 1, failed: 0 })
    })
    assert.equal((await post({
        meta: { session: { attributes: { journey_id: 'journey-1', outcome: 'blocked', step: 'transfer_blocked' } } },
        events: [{ name: 'browser_request', attributes: { duration: 12 } }],
    })).statusCode, 204)
})


test('dynamic nested attributes cannot expand the Axiom column schema', async () => {
    const nested = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`field_${i}`, { value: i }]))
    const post = harness(async (_url, options) => {
        const [event] = JSON.parse(options.body)
        assert.equal(event.step, 'transfer_blocked')
        assert.equal(event.reason_code, 'insufficient_balance')
        assert.equal(typeof event.payload_json, 'string')
        assert.equal(typeof event.meta_json, 'string')
        assert(!Object.values(event).some(value => value !== null && typeof value === 'object'))
        assert.deepEqual(JSON.parse(event.payload_json).attributes.nested, nested)
        assert(Object.keys(event).length < 50)
        return Response.json({ ingested: 1, failed: 0 })
    })
    assert.equal((await post({ meta: { nested }, events: [{
        name: 'swap_lifecycle', attributes: { step: 'transfer_blocked', reason_code: 'insufficient_balance', nested },
    }] })).statusCode, 204)
})


for (const [label, value] of [
    ['nested object', { unexpected: { column: 'value' } }],
    ['array', [{ unexpected: 'column' }]],
    ['number', 42],
    ['boolean', true],
    ['oversized string', 'x'.repeat(257)],
]) {
    test(`promoted identifiers omit a ${label} while preserving diagnostic data`, async () => {
        const post = harness(async (_url, options) => {
            const [event] = JSON.parse(options.body)
            for (const field of ['journey_id', 'swap_id', 'name', 'session_id']) {
                assert.equal(Object.hasOwn(event, field), false, field)
            }
            assert(!Object.values(event).some(item => item !== null && typeof item === 'object'))
            assert.deepEqual(JSON.parse(event.payload_json).name, value)
            assert.deepEqual(JSON.parse(event.meta_json).session.id, value)
            return Response.json({ ingested: 1, failed: 0 })
        })
        assert.equal((await post({
            meta: { session: { id: value, attributes: { journey_id: value, swap_id: value } } },
            events: [{ name: value, attributes: { journey_id: value, swap_id: value } }],
        })).statusCode, 204)
        // The session fallback must be checked as well as explicit event fields.
        assert.equal((await post({
            meta: { session: { id: value, attributes: { journey_id: value, swap_id: value } } },
            events: [{ name: value, attributes: {} }],
        })).statusCode, 204)
    })
}

test('promoted identifiers preserve bounded strings and explicit empty swap IDs', async () => {
    const limit = 'x'.repeat(256)
    const post = harness(async (_url, options) => {
        const [event] = JSON.parse(options.body)
        assert.equal(event.journey_id, limit)
        assert.equal(event.swap_id, '')
        assert.equal(event.name, limit)
        assert.equal(event.session_id, limit)
        return Response.json({ ingested: 1, failed: 0 })
    })
    assert.equal((await post({
        meta: { session: { id: limit, attributes: { journey_id: limit, swap_id: 'previous-swap' } } },
        events: [{ name: limit, attributes: { swap_id: '' } }],
    })).statusCode, 204)
})


test('browser same-origin telemetry survives a reverse proxy host rewrite', async () => {
    const post = harness(async () => Response.json({ ingested: 1, failed: 0 }))
    const headers = {
        host: 'bridge-upstream.vercel.app',
        origin: 'https://layerswap.io',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json',
    }
    assert.equal((await post(batch, { headers })).statusCode, 204)
    assert.equal((await post(batch, { headers: { ...headers, 'sec-fetch-site': 'cross-site' } })).statusCode, 403)
    assert.equal((await post(batch, { headers: { ...headers, 'sec-fetch-site': 'same-site' } })).statusCode, 403)
    assert.equal((await post(batch, { headers: { ...headers, 'sec-fetch-site': undefined } })).statusCode, 403)
})
