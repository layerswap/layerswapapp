import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = new URL('../../', import.meta.url)
const widgetRequire = createRequire(new URL('../../packages/widget/core/package.json', root))
const NETWORKS = [{ name: 'ETHEREUM_MAINNET', tokens: [] }]
const ENV = { NEXT_PUBLIC_API_KEY: 'mainnet', API_KEYS: '{"partner":"partner-key"}' }

function load(path, imports, globals = {}) {
    const compiled = ts.transpileModule(readFileSync(new URL(path, root), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    const exports = {}
    vm.runInNewContext(compiled, {
        exports, Buffer, URLSearchParams, AbortController, AbortSignal, setTimeout, clearTimeout,
        console: { error() {} }, process: { env: ENV }, ...globals,
        require: name => name in imports ? imports[name] : require(name),
    })
    return exports
}

const apiConfig = load('lib/apiConfig.ts', {
    '@layerswap/utils': { LAYERSWAP_API_URL: 'https://api.layerswap.io', LAYERSWAP_API_KEYS: { mainnet: 'mainnet', testnet: 'testnet' } },
})

function response() {
    return Object.assign(new EventEmitter(), {
        statusCode: 200,
        headers: {},
        setHeader(name, value) { this.headers[name] = value },
        status(code) { this.statusCode = code; return this },
        end(body) { this.ended = true; this.body = body },
    })
}

function health({ getSettings = async () => ({ networks: NETWORKS }), networks = async () => ({ data: NETWORKS }) } = {}) {
    const timers = new Map()
    class LayerswapApiClient {
        GetLSNetworksAsync(options) { return networks(options) }
    }
    const { default: handler } = load('pages/api/settings-health.ts', {
        '@layerswap/widget': { getSettings },
        '@layerswap/widget/internal': { LayerswapApiClient },
        '../../lib/apiConfig': apiConfig,
    }, {
        setTimeout: (fn, delay) => { timers.set(fn, delay); return fn },
        clearTimeout: fn => timers.delete(fn),
    })
    const start = (query = {}, method = 'GET') => {
        const res = response()
        return { res, done: handler({ query, method }, res) }
    }
    return {
        LayerswapApiClient, timers, start,
        async probe(query, method) {
            const { res, done } = start(query, method)
            await done
            return res
        },
    }
}

test('settings pages are cached only when healthy and never for swap details', () => {
    const { setSettingsResponseHeaders } = load('helpers/settingsResponse.ts', {})
    for (const [available, cacheSuccess, status, cacheControl] of [
        [true, true, 200, 'public, max-age=0, s-maxage=60, stale-while-revalidate=60, stale-if-error=300'],
        [true, false, 200, 'private, no-store'],
        [false, true, 503, 'private, no-store'],
        [false, false, 503, 'private, no-store'],
    ]) {
        const res = response()
        setSettingsResponseHeaders(res, available, cacheSuccess)
        assert.equal(res.statusCode, status)
        assert.equal(res.headers['Cache-Control'], cacheControl)
        assert.equal(res.headers['Retry-After'], available ? undefined : '15')
    }
})

test('a settings outage serves an uncacheable 503 maintenance page', async () => {
    let settings = { networks: NETWORKS }
    const { getServerSideProps } = load('helpers/getSettings.ts', {
        './settingsHelper': { getThemeData: async () => null },
        '@layerswap/widget': { getSettings: async () => settings, encodeSettingsForSSR: value => value && 'encoded' },
        '@layerswap/widget/internal': { LayerswapApiClient: class {} },
        '../lib/apiConfig': apiConfig,
        '../lib/monitorParams': load('lib/monitorParams.ts', {}),
        './querryHelper': { resolvePersistantQueryParams: () => ({}) },
        '../flags': { resolveExtendedRouteFlags: async () => ({}) },
        './settingsResponse': load('helpers/settingsResponse.ts', {}),
    })
    const render = async () => {
        const res = response()
        const { props } = await getServerSideProps({ res, req: {}, query: {}, resolvedUrl: '/' })
        return { res, props }
    }

    let { res, props } = await render()
    assert.equal(props.settings, 'encoded')
    assert.match(res.headers['Cache-Control'], /s-maxage=60/)

    settings = null
    ;({ res, props } = await render())
    assert.equal(props.settings, null)
    assert.equal(res.statusCode, 503)
    assert.equal(res.headers['Cache-Control'], 'private, no-store')
})

test('readiness returns an empty 204 only when settings include networks', async () => {
    let result
    let call
    const h = health({
        getSettings: async (apiKey, options) => {
            call = { apiKey, options }
            if (result instanceof Error) throw result
            return result
        },
    })
    for (const [value, status] of [[{ networks: NETWORKS }, 204], [null, 503], [{ networks: [] }, 503], [new Error('down'), 503]]) {
        result = value
        const res = await h.probe({ appName: 'partner' })
        assert.equal(res.statusCode, status)
        assert.equal(res.body, undefined)
        assert.equal(res.headers['Cache-Control'], 'private, no-store')
        assert.equal(res.headers['Retry-After'], status === 503 ? '15' : undefined)
        assert.equal(call.apiKey, 'partner-key')
        assert.equal(call.options.includeFeatureFlags, false)
        assert.equal(call.options.signal.aborted, true, 'leftover settings requests are cancelled')
    }
    assert.equal(h.LayerswapApiClient.apiBaseEndpoint, apiConfig.bridgeApiUrl)
    await h.probe({ addressSource: 'partner' })
    assert.equal(call.apiKey, 'partner-key')
    await h.probe({ appName: 'unknown' })
    assert.equal(call.apiKey, 'mainnet')
    assert.equal((await h.probe({}, 'POST')).statusCode, 405)
})

test('swap readiness checks networks without requiring route lists', async () => {
    let networks
    const h = health({
        getSettings: async () => assert.fail('route lists must not be requested'),
        networks: async () => {
            if (networks instanceof Error) throw networks
            return { data: networks }
        },
    })
    for (const [value, status] of [[NETWORKS, 204], [[], 503], [new Error('down'), 503]]) {
        networks = value
        assert.equal((await h.probe({ scope: 'networks' })).statusCode, status)
    }
})

test('readiness fails at its deadline even if settings resolve after cancellation', async () => {
    const h = health({
        getSettings: (_apiKey, { signal }) => new Promise(resolve => {
            signal.addEventListener('abort', () => resolve({ networks: NETWORKS }))
        }),
    })
    const { res, done } = h.start()
    const [[expire, delay]] = h.timers
    assert.equal(delay, 8_000, 'server deadline precedes the ten-second browser timeout')
    expire()
    await done
    assert.equal(res.statusCode, 503)
    assert.equal(h.timers.size, 0)
    assert.equal(res.listenerCount('close'), 0)
})

test('a disconnected probe cancels backend work and writes nothing', async () => {
    let signal
    const h = health({
        getSettings: (_apiKey, options) => new Promise((_resolve, reject) => {
            signal = options.signal
            signal.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    })
    const { res, done } = h.start()
    res.destroyed = true
    res.emit('close')
    await done
    assert.equal(signal.aborted, true)
    assert.equal(res.ended, undefined)
    assert.equal(h.timers.size, 0)
    assert.equal(res.listenerCount('close'), 0)
})

test('aborting getSettings cancels every backend request without reporting errors', async () => {
    const axios = widgetRequire('axios')
    const requests = []
    const reported = []
    const adapter = config => new Promise((_resolve, reject) => {
        const request = { url: config.url, aborted: false }
        requests.push(request)
        config.signal.addEventListener('abort', () => {
            request.aborted = true
            reject(new axios.CanceledError())
        })
    })
    const { default: ApiClient } = load('../../packages/widget/core/src/lib/apiClients/layerSwapApiClient.ts', {
        '../AppSettings': { default: { LayerswapApiUri: 'https://backend.invalid', LayerswapApiKeys: { mainnet: 'mainnet' } } },
        '../axiosInterceptor': { InitializeAuthInstance: () => axios.create(), InitializeUnauthInstance: () => axios.create({ adapter }) },
        'uuid': { v4: () => 'test-id' },
        '../Errors/AuthRefreshFailedError': { AuthRefreshFailedError: class extends Error {} },
        '@layerswap/widget-types': { EmptyApiResponse: class {} },
        '@/lib/ErrorHandler': { ErrorHandler: error => reported.push(error) },
        '../widgetTelemetry': { startApiOperation: () => () => {} },
        '../atomicBatchActions': {},
    })
    const { getSettings } = load('../../packages/widget/core/src/helpers/getSettings/getSettings.ts', {
        '../../lib/apiClients/layerSwapApiClient': { default: ApiClient },
        '../../lib/extendedRoutes/remoteFlags': {},
    }, { console: { error: error => reported.push(error) } })

    const controller = new AbortController()
    const settings = getSettings('mainnet', { includeFeatureFlags: false, signal: controller.signal })
    await Promise.resolve()
    assert.equal(requests.length, 4)
    controller.abort()
    assert.equal(await settings, null)
    assert.ok(requests.every(request => request.aborted))
    assert.deepEqual(reported, [])
})

test('widget settings serve built-in keys only and cache only complete catalogs', async () => {
    const { compactSettings } = load('../../packages/widget/core/src/helpers/settingsCompression.ts', { fflate: widgetRequire('fflate') })
    const networks = [{ name: 'ETHEREUM_MAINNET', tokens: [{ symbol: 'ETH' }] }]
    const unmatched = [{ name: 'ETHEREUM_MAINNET', tokens: [{ symbol: 'OTHER' }] }]
    const complete = { networks, sourceExchanges: [{ name: 'exchange' }], sourceRoutes: networks, destinationRoutes: networks }
    const probe = async (settings, query) => {
        const keys = []
        const { default: handler } = load('pages/api/widget-settings.ts', {
            '@layerswap/utils': { LAYERSWAP_API_KEYS: { mainnet: 'mainnet', testnet: 'testnet' } },
            '@layerswap/widget': { compactSettings, getSettings: async key => { keys.push(key); return settings } },
            '@layerswap/widget/internal': { LayerswapApiClient: class {} },
            '../../lib/apiConfig': apiConfig,
            '../../helpers/settingsResponse': load('helpers/settingsResponse.ts', {}),
        })
        const res = Object.assign(response(), { json(body) { this.end(body) } })
        await handler({ query: { version: 'testnet', format: '2', ...query }, method: 'GET' }, res)
        return { res, keys }
    }

    const ok = await probe(complete)
    assert.deepEqual(ok.keys, ['testnet'])
    assert.deepEqual(ok.res.body, compactSettings(complete))
    assert.equal(ok.res.headers['Cache-Control'], 'public, max-age=0, s-maxage=60, stale-while-revalidate=180, stale-if-error=300')

    for (const settings of [null, { ...complete, sourceExchanges: [] }, { ...complete, sourceRoutes: [] }, { ...complete, destinationRoutes: unmatched }]) {
        const { res } = await probe(settings)
        assert.equal(res.statusCode, 503)
        assert.match(res.headers['Cache-Control'], /no-store/)
    }

    const unknown = await probe(complete, { version: 'mainnet', appName: 'partner' })
    assert.deepEqual(unknown.keys, ['mainnet'])
    for (const query of [{ version: 'partner-key' }, { format: undefined }, { format: '3' }]) {
        const invalid = await probe(complete, query)
        assert.equal(invalid.res.statusCode, 400)
        assert.deepEqual(invalid.keys, [])
    }
})
