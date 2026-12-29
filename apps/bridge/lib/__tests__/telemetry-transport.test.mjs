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
            '@layerswap/telemetry': fileURLToPath(new URL('../../../../packages/telemetry/src', import.meta.url)),
        },
    }).outputFiles[0].text
}
const compiled = compile('../telemetry.ts')
const explorer = compile('../../../explorer/lib/telemetry.ts')
const landing = compile('../../../landing/src/lib/telemetry.ts')

function browser({ env, pathname = '/app', storage = new Map(), source = compiled }) {
    const listeners = new Map()
    const requests = []
    // Event path order: window capture, document capture, document bubble, window bubble.
    const listen = (capturePhase, bubblePhase) => (name, handler, options) => {
        const phase = options === true || options?.capture ? capturePhase : bubblePhase
        listeners.set(name, [...listeners.get(name) ?? [], { handler, phase }])
    }
    const dispatch = (name, event = {}) => {
        for (const { handler } of [...listeners.get(name) ?? []].sort((a, b) => a.phase - b.phase)) handler(event)
    }
    const document = { visibilityState: 'visible', addEventListener: listen(1, 2) }
    const window = {
        location: { pathname, origin: 'https://layerswap.io' },
        sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
        console: { error() {}, debug() {}, log() {}, info() {}, warn() {} },
        addEventListener: listen(0, 3),
    }
    const module = { exports: {} }
    vm.runInNewContext(source, {
        module, require, Error, TextEncoder, URL, performance, clearTimeout() {}, setTimeout: () => 1, window,
        document,
        process: { env },
        fetch: async (url, { body, keepalive }) => requests.push({ url, body: JSON.parse(body), keepalive }),
    })
    return { telemetry: { ...module.exports.telemetry, ...module.exports }, window, document, listeners, dispatch, requests }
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
    telemetry.captureMeasurement('lcp', 300, 'web-vitals')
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
    assert.equal(second.measurements[0].type, 'web-vitals')
    assert.equal(second.measurements[0].values.lcp, 300)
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

test('a metric reported by a later document listener on hide is sent with that hide', () => {
    const { telemetry, document, dispatch, requests } = browser({ env: axiomEnv })
    telemetry.initTelemetry()
    document.addEventListener('visibilitychange', () => telemetry.captureMeasurement('cls', 0.1, 'web-vitals'))
    document.visibilityState = 'hidden'
    dispatch('visibilitychange')
    assert.equal(requests.length, 1)
    assert.equal(requests[0].keepalive, true)
    assert.equal(requests[0].body.measurements[0].values.cls, 0.1)
})

test('text logged beside an error is kept and redacted', () => {
    const { telemetry, window, dispatch, requests } = browser({ env: axiomEnv })
    telemetry.initTelemetry()
    window.console.error('Sender: Failed to send batch', new TypeError('Failed to fetch'), { api_key: 'sample-secret' })
    window.console.error(new Error('logged alone'))
    dispatch('pagehide')
    const [withText, alone] = requests[0].body.exceptions
    assert.equal(withText.value, 'Failed to fetch')
    assert.equal(withText.context.console_message, 'Sender: Failed to send batch {"api_key":"[REDACTED]"}')
    assert.equal('console_message' in alone.context, false)
})

test('searched values in URLs are removed from every part of an exception', () => {
    const { telemetry, window, dispatch, requests } = browser({ env: axiomEnv, source: explorer })
    telemetry.initTelemetry()
    const error = new TypeError('Cannot open /0xsearched?tab=0xsearched or https://api.layerswap.io/api/v2/explorer/0xsearched?page=1 // //api.layerswap.io/explorer/0xsearched?tab=0xsearched#0xsearched')
    error.stack = [
        'TypeError: failed',
        '    at open (https://layerswap.io/_next/static/chunks/app/page-1f.js?dpl=abc:1:2345)',
        '    at https://plausible.io/js/script.js:3:7',
        '    at https://layerswap.io/0xsearched:12:5',
    ].join('\n')
    window.console.error('Failed to fetch RSC payload for https://layerswap.io/0xsearched#0xsearched. Falling back to browser navigation.', error, { href: "/it's 0xsearched".replace(' ', '%20') })
    dispatch('pagehide')

    const [exception] = requests[0].body.exceptions
    assert.equal(exception.value, 'Cannot open /[searchParam] or https://api.layerswap.io/[path] // https://api.layerswap.io/[path]')
    assert.deepEqual(exception.stack.split('\n').slice(1), [
        '    at open (https://layerswap.io/_next/static/chunks/app/page-1f.js:1:2345)',
        '    at https://plausible.io/js/script.js:3:7',
        '    at https://layerswap.io/[searchParam]',
    ])
    assert.equal(exception.context.console_message, 'Failed to fetch RSC payload for https://layerswap.io/[searchParam]. Falling back to browser navigation. {"href":"/[searchParam]"}')
    assert.doesNotMatch(JSON.stringify(requests), /0xsearched/)
})

test('Landing keeps public routes but removes unknown paths and provider URLs from diagnostics', () => {
    const { telemetry, window, dispatch, requests } = browser({
        env: axiomEnv, source: landing, pathname: '/missing/private-identifier',
    })
    telemetry.setTelemetryView('/404')
    telemetry.captureEvent('browser_experience', { step: 'page_viewed', route: '/404' })
    const error = new Error('Cannot load https://provider.invalid/v2/private-key?other=private-query')
    error.stack = 'at https://layerswap.io/missing/private-frame:10:2'
    window.console.error('Loading /transfer/private-slug', error)

    window.location.pathname = '/transfer/solana/'
    telemetry.startOperation('widget_load')('succeeded')
    dispatch('pagehide')

    const [missing, guide] = requests.map(request => request.body)
    assert.equal(missing.meta.page.id, '/[path]')
    assert.equal(missing.exceptions[0].value, 'Cannot load https://provider.invalid/[path]')
    assert.equal(missing.exceptions[0].context.console_message, 'Loading /transfer/[network]')
    assert.equal(guide.meta.page.id, '/transfer/[network]')
    assert.equal(guide.events[0].attributes.route, '/transfer/[network]')
    assert.doesNotMatch(JSON.stringify(requests), /private-/)
})

test('an operation is reported once with its outcome, duration and the route it started on', () => {
    const { telemetry, window, dispatch, requests } = browser({ env: axiomEnv, source: explorer, pathname: '/0x1' })
    // The URL has changed, but the new page has not set its view yet.
    telemetry.setTelemetryView('/')
    const finish = telemetry.startOperation('search', { query_type: 'address' })
    window.location.pathname = '/analytics'
    telemetry.setTelemetryView('/analytics')
    finish('failed', { http_status: 500 })
    finish('succeeded')
    dispatch('pagehide')
    assert.equal(requests[0].body.events.length, 1)
    const [{ name, attributes }] = requests[0].body.events
    assert.equal(name, 'app_operation')
    const { operation_id, duration_ms, ...rest } = attributes
    assert.deepEqual(rest, { query_type: 'address', http_status: '500', operation: 'search', outcome: 'failed', route: '/[searchParam]' })
    assert.ok(operation_id)
    assert.match(duration_ms, /^\d+$/)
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
