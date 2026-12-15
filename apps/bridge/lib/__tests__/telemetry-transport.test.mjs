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
        alias: {
            '@layerswap/utils': fileURLToPath(new URL('../../../../packages/utils/src/environment.ts', import.meta.url)),
            '@layerswap/telemetry/browser': fileURLToPath(new URL('../../../../packages/telemetry/src/browser.ts', import.meta.url)),
        },
    }).outputFiles[0].text
}
const compiled = compile('../telemetry.ts')

function browser({ env, pathname = '/app', storage = new Map() }) {
    const listeners = new Map()
    const requests = []
    const addEventListener = (name, handler, options) => {
        const capture = options === true || !!options?.capture
        listeners.set(name, [...listeners.get(name) ?? [], { handler, capture }])
    }
    // At the target, capture listeners run before bubble listeners.
    const dispatch = (name, event = {}) => {
        const registered = listeners.get(name) ?? []
        for (const { handler } of [...registered.filter(l => l.capture), ...registered.filter(l => !l.capture)]) handler(event)
    }
    const window = {
        location: { pathname },
        sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
        console: { error() {}, debug() {}, log() {}, info() {}, warn() {} },
        addEventListener,
    }
    const module = { exports: {} }
    vm.runInNewContext(compiled, {
        module, require, Error, TextEncoder, clearTimeout() {}, setTimeout: () => 1, window,
        document: { addEventListener },
        process: { env },
        fetch: async (url, { body, keepalive }) => requests.push({ url, body: JSON.parse(body), keepalive }),
    })
    return { telemetry: module.exports, window, listeners, dispatch, requests }
}

test('Axiom batches keep event-time context, preserve session identity and redact credentials', () => {
    const env = {
        NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true',
        NEXT_PUBLIC_AXIOM_TELEMETRY_PATH: '/app/api/axiom',
        NEXT_PUBLIC_API_KEY: LAYERSWAP_API_KEYS.testnet,
    }
    const storage = new Map()
    const { telemetry, dispatch, requests } = browser({ env, storage })
    telemetry.initTelemetry()
    telemetry.setSwapContext({ swap_id: 'swap-a', journey_id: 'journey-a' })
    telemetry.setTelemetryView('/swap/[swapId]')
    telemetry.captureEvent('swap_lifecycle', { step: 'swap_created', api_key: 'sample-secret' })
    telemetry.setSwapContext({ swap_id: 'swap-b' })
    dispatch('error', { error: new Error('Bearer sample-secret') })
    telemetry.captureMeasurement('LCP', 300, 'web-vital')
    dispatch('pagehide')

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
    reloaded.dispatch('pagehide')
    const reloadedSession = reloaded.requests[0].body.meta.session
    assert.equal(reloadedSession.id, first.meta.session.id)
    assert.deepEqual(reloadedSession.attributes, {})
})

const axiomEnv = { NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: 'true', NODE_ENV: 'production' }

test('a repeated exception is reported once, as when React logs and rethrows a render error', () => {
    const { telemetry, window, dispatch, requests } = browser({ env: axiomEnv })
    telemetry.initTelemetry()
    const error = new Error('render failed')
    window.console.error(error)
    dispatch('error', { error })
    assert.equal(telemetry.captureException(new Error('render failed')), true)
    telemetry.captureException(new Error('other failure'))
    dispatch('pagehide')
    assert.deepEqual(requests[0].body.exceptions.map(e => e.value), ['render failed', 'other failure'])
})

test('a queue that overflows while the page unloads still sends with keepalive', () => {
    const { telemetry, window, dispatch, requests } = browser({ env: axiomEnv })
    telemetry.initTelemetry()
    window.addEventListener('pagehide', () => {
        for (let i = 0; i < 8; i++) telemetry.captureEvent('engagement', { note: 'x'.repeat(8_000) })
    }, { capture: true })
    dispatch('pagehide')
    assert(requests.length >= 2)
    assert(requests.every(request => request.keepalive))
})

test('local telemetry uses the local collector and timeline previews install no handlers', () => {
    const env = { NODE_ENV: 'development' }
    const local = browser({ env })
    local.telemetry.initTelemetry()
    local.window.console.info('local diagnostic')
    local.dispatch('pagehide')
    assert.equal(local.requests[0].url, '/api/local-telemetry')
    assert.equal(local.requests[0].body.logs[0].message, 'local diagnostic')

    const timeline = browser({ env, pathname: '/app/timeline' })
    assert.equal(timeline.telemetry.captureEvent('synthetic_swap'), false)
    assert.equal(timeline.listeners.size, 0)
    assert.equal(timeline.requests.length, 0)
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
