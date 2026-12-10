import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { buildSync } from 'esbuild'
import { LAYERSWAP_API_KEYS, LAYERSWAP_API_URL } from '../../../../packages/utils/src/environment.ts'

const require = createRequire(import.meta.url)
function compile(name) {
    return buildSync({
        entryPoints: [fileURLToPath(new URL(name, import.meta.url))],
        bundle: true, platform: 'node', packages: 'external', write: false,
        alias: { '@layerswap/utils': fileURLToPath(new URL('../../../../packages/utils/src/environment.ts', import.meta.url)) },
    }).outputFiles[0].text
}
const compiled = compile('../telemetry.ts')

function browser({ env, pathname = '/app', storage = new Map(), respond = () => new Response(null, { status: 204 }) }) {
    const listeners = new Map()
    const requests = []
    const timers = new Map()
    let now = Date.parse('2026-10-26T12:01:00.000Z')
    let timerId = 0
    class TestDate extends Date {
        static now() { return now }
    }
    async function advance(ms) {
        const end = now + ms
        for (;;) {
            const next = [...timers].sort((a, b) => a[1].time - b[1].time)[0]
            if (!next || next[1].time > end) break
            const [id, { callback, time }] = next
            now = time
            timers.delete(id)
            callback()
            await new Promise(setImmediate)
        }
        now = end
    }
    const window = {
        location: { pathname },
        sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
        console: { error() {}, debug() {}, log() {}, info() {}, warn() {} },
        addEventListener: (name, handler) => listeners.set(name, handler),
    }
    const module = { exports: {} }
    vm.runInNewContext(compiled, {
        module, require, Error, TextEncoder, window, Date: TestDate,
        Math: Object.assign(Object.create(Math), { random: () => 0 }),
        clearTimeout: id => timers.delete(id),
        setTimeout: (callback, delay) => { timers.set(++timerId, { callback, time: now + delay }); return timerId },
        document: { addEventListener: window.addEventListener },
        process: { env },
        fetch: async (url, { body, keepalive }) => {
            requests.push({ url, body: JSON.parse(body), keepalive })
            return respond(requests.length, now)
        },
    })
    return { telemetry: module.exports, window, listeners, requests, advance }
}

test('Axiom batches keep event-time context, preserve session identity and redact credentials', () => {
    const env = {
        NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true',
        NEXT_PUBLIC_AXIOM_TELEMETRY_PATH: '/app/api/axiom',
        NEXT_PUBLIC_API_KEY: LAYERSWAP_API_KEYS.testnet,
    }
    const storage = new Map()
    const { telemetry, listeners, requests } = browser({ env, storage })
    telemetry.initTelemetry()
    telemetry.setSwapContext({ swap_id: 'swap-a', journey_id: 'journey-a' })
    telemetry.setTelemetryView('/swap/[swapId]')
    telemetry.captureEvent('swap_lifecycle', { step: 'swap_created', api_key: 'sample-secret' })
    telemetry.setSwapContext({ swap_id: 'swap-b' })
    listeners.get('error')({ error: new Error('Bearer sample-secret') })
    telemetry.captureMeasurement('LCP', 300, 'web-vital')
    listeners.get('pagehide')()

    assert.equal(requests.length, 2)
    assert(requests.every(request => request.url === '/app/api/axiom' && request.keepalive))
    const [first, second] = requests.map(request => request.body)
    assert.equal(first.meta.app.environment, 'testnet')
    assert.equal(first.meta.view.name, '/swap/[swapId]')
    assert.equal(first.meta.session.attributes.swap_id, 'swap-a')
    assert.equal(first.events[0].attributes.api_key, '[REDACTED]')
    assert.equal(second.meta.session.attributes.swap_id, 'swap-b')
    assert.equal(second.meta.session.attributes.journey_id, undefined)
    assert.equal(first.meta.session.id, second.meta.session.id)
    assert.equal(second.exceptions[0].value, 'Bearer [REDACTED]')
    assert.equal(second.measurements[0].values.LCP, 300)
    assert.doesNotMatch(JSON.stringify(requests), /sample-secret/)

    const reloaded = browser({ env, storage })
    reloaded.telemetry.captureEvent('after_reload')
    reloaded.listeners.get('pagehide')()
    const reloadedSession = reloaded.requests[0].body.meta.session
    assert.equal(reloadedSession.id, first.meta.session.id)
    assert.deepEqual(reloadedSession.attributes, {})
})

test('local telemetry uses the local collector and timeline previews install no handlers', () => {
    const env = { NODE_ENV: 'development' }
    const local = browser({ env })
    local.telemetry.initTelemetry()
    local.window.console.info('local diagnostic')
    local.listeners.get('pagehide')()
    assert.equal(local.requests[0].url, '/api/local-telemetry')
    assert.equal(local.requests[0].body.logs[0].message, 'local diagnostic')

    const timeline = browser({ env, pathname: '/app/timeline' })
    assert.equal(timeline.telemetry.captureEvent('synthetic_swap'), false)
    assert.equal(timeline.listeners.size, 0)
    assert.equal(timeline.requests.length, 0)
})

test('throttled batches keep their original payload and new batches wait for Retry-After', async () => {
    const { telemetry, listeners, requests, advance } = browser({
        env: { NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true' },
        respond: count => count === 1
            ? new Response(null, { status: 429, headers: { 'Retry-After': '3' } })
            : new Response(null, { status: 204 }),
    })
    telemetry.captureEvent('first')
    await advance(1_000)
    assert.equal(requests.length, 1)

    telemetry.captureEvent('second')
    listeners.get('pagehide')()
    await advance(2_999)
    assert.equal(requests.length, 1)

    await advance(1)
    assert.equal(requests.length, 3)
    assert.deepEqual(requests[1].body, requests[0].body)
    assert.equal(requests[2].body.events[0].name, 'second')
})

test('honors an HTTP-date Retry-After and stops after two retries', async () => {
    const { telemetry, requests, advance } = browser({
        env: { NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true' },
        respond: (count, now) => new Response(null, {
            status: 429,
            headers: count === 1 ? { 'Retry-After': new Date(now + 5000).toUTCString() } : {},
        }),
    })
    telemetry.captureEvent('persistent_throttle')
    await advance(5_999)
    assert.equal(requests.length, 1)
    await advance(1)
    assert.equal(requests.length, 2)
    await advance(30_000)
    assert.equal(requests.length, 3)
    assert(requests.every(request => request.body.events[0].name === 'persistent_throttle'))
})

test('bounds the bytes retained during backoff', async () => {
    const { telemetry, requests, advance } = browser({
        env: { NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true' },
        respond: count => count === 1
            ? new Response(null, { status: 429, headers: { 'Retry-After': '10' } })
            : new Response(null, { status: 204 }),
    })
    telemetry.captureEvent('throttled')
    await advance(1_000)
    for (let i = 0; i < 12; i++) {
        telemetry.captureEvent('queued', { padding: 'é'.repeat(3500) })
        await advance(500)
    }
    assert.equal(requests.length, 1)
    await advance(4_000)
    const forwarded = requests.slice(1).map(request => JSON.stringify(request.body))
    assert(forwarded.length > 1)
    assert(forwarded.reduce((bytes, body) => bytes + Buffer.byteLength(body), 0) <= 48 * 1024)
})

test('deferred delivery remains silent on the timeline preview', async () => {
    const { telemetry, window, requests, advance } = browser({
        env: { NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true' },
        respond: () => new Response(null, { status: 429, headers: { 'Retry-After': '2' } }),
    })
    telemetry.captureEvent('live_route')
    await advance(1_000)
    window.location.pathname = '/app/timeline'
    await advance(10_000)
    assert.equal(requests.length, 1)
})

test('the bridge resolves mainnet by default and selects testnet by key on the production host', () => {
    const config = compile('../apiConfig.ts')
    const load = env => {
        const module = { exports: {} }
        vm.runInNewContext(config, { module, process: { env } })
        return module.exports
    }
    const defaults = load({})
    assert.equal(defaults.bridgeApiKey, LAYERSWAP_API_KEYS.mainnet)
    assert.equal(defaults.getBridgeApiVersion(), 'mainnet')
    const testnet = load({ NEXT_PUBLIC_API_KEY: LAYERSWAP_API_KEYS.testnet })
    assert.equal(testnet.getBridgeApiKey(), LAYERSWAP_API_KEYS.testnet)
    assert.equal(testnet.getBridgeApiVersion(), 'testnet')
    assert.equal(defaults.bridgeApiUrl, LAYERSWAP_API_URL)
    assert.equal(testnet.bridgeApiUrl, LAYERSWAP_API_URL)
})
