import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { buildSync } from 'esbuild'

const compile = route => buildSync({
    entryPoints: [fileURLToPath(new URL(route, import.meta.url))],
    bundle: true, platform: 'node', packages: 'external', write: false,
    alias: { '@layerswap/telemetry/server': fileURLToPath(new URL('../../../../packages/telemetry/src/server.ts', import.meta.url)) },
}).outputFiles[0].text
const compiled = compile('../../pages/api/axiom.ts')
function harness(fetch, env = {}, source = compiled) {
    const module = { exports: {} }
    vm.runInNewContext(source, { module, require: createRequire(import.meta.url), URL, AbortSignal, console: { error() {} },
        process: { env: { AXIOM_TOKEN: 'secret', AXIOM_DATASET: 'frontend', ...env } }, fetch })
    return async (body, overrides = {}) => {
        const res = { setHeader() {}, status(code) { this.statusCode = code; return this }, end() {}, json(body) { this.body = body } }
        await module.exports.default({ method: 'POST', headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json' }, body, ...overrides }, res)
        return res
    }
}
const batch = { meta: { session: { id: 'session-1', attributes: { journey_id: 'old', swap_id: 'swap-1' } } }, events: [
    { name: 'swap_lifecycle', timestamp: '2026-10-26T12:00:00Z', attributes: { journey_id: 'journey-1', step: 'swap_completed' } },
] }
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
test('all signals carry browser diagnostics in the existing metadata field', async () => {
    const userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
    const headers = { 'content-type': 'application/json', 'user-agent': userAgent }
    const olderClient = { name: 'Firefox', version: '132.0', language: 'en-US' }
    for (const [input, hints, expected] of [
        [{}, {}, { name: 'Chrome', version: '130.0.0.0', os: 'Linux x86_64' }],
        [{}, { 'sec-ch-ua': '"Chromium";v="130", "Brave";v="130"' }, { name: 'Brave', version: '130', os: 'Linux x86_64' }],
        [{ browser: olderClient }, {}, olderClient],
    ]) {
        let records
        const post = harness(async (_url, options) => {
            records = JSON.parse(options.body)
            return Response.json({ ingested: records.length, failed: 0 })
        })
        const res = await post({ ...batch, meta: input, exceptions: [{ value: 'Signing failed' }] }, { headers: { ...headers, ...hints } })
        assert.equal(res.statusCode, 204)
        assert.equal(records.length, 2)
        for (const row of records) {
            assert.deepEqual(JSON.parse(row.meta_json).browser, expected)
            assert.equal(row.browser, undefined)
        }
    }
})

test('rejects unconfigured, cross-site, malformed and oversized batches before forwarding', async () => {
    const unexpected = () => assert.fail('must not forward')
    assert.equal((await harness(unexpected, { AXIOM_TOKEN: '' })(batch)).statusCode, 503)
    const post = harness(unexpected)
    assert.equal((await post(batch, { headers: { 'sec-fetch-site': 'cross-site' } })).statusCode, 403)
    assert.equal((await post({ meta: {}, events: [null] })).statusCode, 400)
    assert.equal((await post({ meta: {}, events: Array(1001).fill({}) })).statusCode, 413)
})
test('reports upstream errors and partial ingestion without exposing upstream responses', async () => {
    for (const response of [Response.json({ failed: 1, ingested: 0 }), new Response('secret details', { status: 500 })]) {
        const res = await harness(async () => response)(batch)
        assert.equal(res.statusCode, 502)
        assert(!JSON.stringify(res).includes('secret'))
    }
    assert.equal((await harness(async () => { throw new Error('network') })(batch)).statusCode, 502)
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

for (const [app, route] of [
    ['landing', '../../../landing/src/pages/api/axiom.ts'],
    ['dashboard', '../../../dashboard/pages/api/axiom.ts'],
    ['explorer', '../../../explorer/pages/api/axiom.ts'],
]) {
    test(`${app} accepts a full client batch but not metadata repeated past the output limit`, async () => {
        const forwarded = []
        const post = harness(async (_url, options) => {
            const records = JSON.parse(options.body)
            forwarded.push(records.length)
            return Response.json({ ingested: records.length, failed: 0 })
        }, {}, compile(route))
        const measurement = { type: 'web-vitals', values: { cls: 0.1 }, timestamp: '2026-10-26T12:00:00Z' }
        const full = Math.floor(48 * 1024 / (JSON.stringify(measurement).length + 1))

        assert.equal((await post({ ...batch, events: undefined, measurements: Array(full).fill(measurement) })).statusCode, 204)
        assert.equal((await post({ meta: { padding: 'a'.repeat(60 * 1024) }, events: Array(20).fill({}) })).statusCode, 413)
        assert.deepEqual(forwarded, [full])
    })
}
