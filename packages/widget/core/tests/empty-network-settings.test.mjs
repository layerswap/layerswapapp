import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'
import * as React from 'react'
import ts from 'typescript'

const require = createRequire(import.meta.url)

function loadSource(path, imports = {}) {
    const { outputText } = ts.transpileModule(readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    })
    const module = { exports: {} }
    new Function('require', 'module', 'exports', outputText)(name => {
        if (name in imports) return imports[name]
        return require(name)
    }, module, module.exports)
    return module.exports
}

const { compactSettings, encodeSettingsForSSR, inflateSettings } = loadSource('helpers/settingsCompression.ts')
const { gzipSync, strToU8 } = require('fflate')
const emptySettings = { networks: [], sourceExchanges: [], sourceRoutes: [], destinationRoutes: [] }

function encodeSettings(settings) {
    return {
        __encodedSettingsV1: true,
        algorithm: 'gzip-base64',
        payload: Buffer.from(gzipSync(strToU8(JSON.stringify(settings)))).toString('base64'),
    }
}

test('empty network settings remain unavailable across SSR encoding and inflation', () => {
    assert.equal(compactSettings(emptySettings), null)
    assert.equal(encodeSettingsForSSR(emptySettings), null)
    assert.equal(inflateSettings(emptySettings), null)
    const compressed = { ...emptySettings, tokenColumns: [], __compressedSettingsV2: true }
    assert.equal(inflateSettings(compressed), null)
    const encoded = encodeSettings(compressed)
    assert.equal(inflateSettings(encoded), null)
    assert.equal(inflateSettings(encoded), null) // Cached results retain the maintenance state.
    assert.equal(inflateSettings(null), null)
    assert.equal(inflateSettings({ featureFlags: {} }), null)
})

test('valid network settings survive the SSR round trip', () => {
    const settings = { ...emptySettings, networks: [{ name: 'ETHEREUM_MAINNET', tokens: [] }], featureFlags: {} }
    assert.deepEqual(inflateSettings(encodeSettingsForSSR(settings)), settings)
})

test('a successful networks API response with an empty array is rejected', async () => {
    class ApiClient {
        GetLSNetworksAsync() { return Promise.resolve({ data: [] }) }
        GetSourceExchangesAsync() { return Promise.resolve({ data: [] }) }
        GetRoutesAsync() { return Promise.resolve({ data: [] }) }
    }
    const { getSettings } = loadSource('helpers/getSettings/getSettings.ts', {
        '../../lib/apiClients/layerSwapApiClient': { default: ApiClient },
        '../../lib/extendedRoutes/remoteFlags': { fetchExtendedRouteFlags: async () => undefined },
    })
    assert.equal(await getSettings('mainnet'), null)
})

test('SSR keeps route tokens and networks missing from the network catalog, in order', () => {
    const bnb = { symbol: 'BNB', asset: 'BNB' }
    const usdc = { symbol: 'USDC', asset: 'USDC' }
    const missing = { symbol: 'BNBTiger', asset: 'BNBTiger', status: 'active' }
    const bsc = { name: 'BSC_MAINNET', tokens: [bnb, usdc] }
    const base = { name: 'BASE_MAINNET', tokens: [usdc] }
    const newcomer = { name: 'NEW_MAINNET', type: 'evm', tokens: [{ ...usdc, status: 'active' }] }
    const sourceRoutes = [{ ...bsc, tokens: [missing, usdc, missing, bnb, missing] }, newcomer, { ...base, tokens: [missing] }]
    const settings = { ...emptySettings, networks: [bsc, base], sourceRoutes, destinationRoutes: [newcomer], featureFlags: {} }
    assert.deepEqual(inflateSettings(encodeSettingsForSSR(settings)), settings)
})

test('settings keep absent fields, route order and per-route token values', () => {
    const eth = { symbol: 'ETH', contract: null, source_rank: 1 }
    const usdc = { symbol: 'USDC', contract: '0x1', source_rank: 2, group: 'USDC' }
    const dai = { symbol: 'DAI', contract: '0x2' }
    const base = { name: 'BASE_MAINNET', tokens: [eth, usdc] }
    const bsc = { name: 'BSC_MAINNET', tokens: [dai] }
    const sourceRoutes = [
        { ...bsc, tokens: [{ ...dai, status: 'active' }], deposit_methods: ['wallet'] },
        { ...base, source_rank: 3, tokens: [{ ...usdc, status: 'active' }, { ...eth, status: 'inactive', source_rank: null }] },
    ]
    const destinationRoutes = [{ ...base, refuel_asset: null, tokens: [eth, { ...usdc, status: 'not_found' }] }]
    const settings = { ...emptySettings, networks: [base, bsc], sourceRoutes, destinationRoutes, featureFlags: {} }
    assert.deepEqual(inflateSettings(encodeSettingsForSSR(settings)), settings)
})

function clientSettings({ apiUrl = 'https://api.layerswap.io', catalog, api = async () => ({ source: 'api' }) }) {
    const calls = []
    class ApiClient { static apiBaseEndpoint = apiUrl }
    const { getClientSettings } = loadSource('helpers/getSettings/getClientSettings.ts', {
        '@layerswap/utils': { LAYERSWAP_API_URL: 'https://api.layerswap.io', LAYERSWAP_API_KEYS: { mainnet: 'mainnet-key', testnet: 'testnet-key' } },
        '../../lib/apiClients/layerSwapApiClient': { default: ApiClient },
        '../../lib/extendedRoutes/remoteFlags': { fetchExtendedRouteFlags: async () => ({ polymarket: true }) },
        '../settingsCompression': { inflateSettings },
        './getSettings': { getSettings: (key, options) => { calls.push(key); ApiClient.apiKey = key; return api(options) } },
    })
    const load = async (key, signal) => {
        const originalFetch = globalThis.fetch
        globalThis.fetch = async (url, init) => { calls.push(new URL(url).search); return catalog(init) }
        try { return await getClientSettings(key, signal) } finally { globalThis.fetch = originalFetch }
    }
    return { load, calls, ApiClient }
}

const catalogSettings = { ...emptySettings, networks: [{ name: 'ETHEREUM_MAINNET', tokens: [] }] }
const catalogCall = '?version=mainnet&format=2'

test('built-in keys load the cached catalog and fall back to the API without waiting', async () => {
    const cached = clientSettings({ catalog: () => Response.json(compactSettings(catalogSettings)) })
    assert.deepEqual(await cached.load('testnet-key'), { ...catalogSettings, featureFlags: { polymarket: true } })
    assert.deepEqual(cached.calls, ['?version=testnet&format=2'])
    assert.equal(cached.ApiClient.apiKey, 'testnet-key')

    mock.timers.enable({ apis: ['setTimeout'] }) // Never advanced, so a delayed fallback would hang.
    try {
        const { __compressedSettingsV2, ...unknownFormat } = compactSettings(catalogSettings)
        for (const catalog of [
            () => new Response(null, { status: 503 }),
            () => { throw new TypeError('blocked') },
            () => Response.json({ ...unknownFormat, __compressedSettingsV3: true }),
        ]) {
            const failed = clientSettings({ catalog })
            assert.deepEqual(await failed.load('mainnet-key'), { source: 'api', featureFlags: { polymarket: true } })
            assert.deepEqual(failed.calls, [catalogCall, 'mainnet-key'])
        }
    } finally {
        mock.timers.reset()
    }
})

test('partner keys and custom API hosts never use the shared catalog', async () => {
    const partner = clientSettings({})
    await partner.load('partner-key')
    assert.deepEqual(partner.calls, ['partner-key'])
    const customHost = clientSettings({ apiUrl: 'https://api.test' })
    await customHost.load('mainnet-key')
    assert.deepEqual(customHost.calls, ['mainnet-key'])
})

const flush = () => new Promise(resolve => setImmediate(resolve))

/** A request the test settles by hand, which rejects when aborted like fetch does. */
function pendingRequest() {
    const request = {}
    request.start = ({ signal }) => new Promise((resolve, reject) => {
        Object.assign(request, { signal, resolve })
        signal.addEventListener('abort', () => reject(signal.reason))
    })
    return request
}

function pendingLoad() {
    const catalog = pendingRequest(), api = pendingRequest()
    const client = clientSettings({ catalog: catalog.start, api: options => api.start(options).catch(() => null) })
    return { ...client, catalog, api }
}

const withTimers = run => async () => {
    mock.timers.enable({ apis: ['setTimeout'] })
    try { await run() } finally { mock.timers.reset() }
}

test('a replaced load cancels its requests and never touches the active API key', withTimers(async () => {
    for (const delay of [0, 2_000]) {
        const { load, calls, ApiClient, catalog, api } = pendingLoad()
        const controller = new AbortController()
        const loading = load('mainnet-key', controller.signal)
        mock.timers.tick(delay)
        const started = [...calls]
        assert.deepEqual(started, delay ? [catalogCall, 'mainnet-key'] : [catalogCall])
        ApiClient.apiKey = 'active-key'
        catalog.resolve(new Response('{}')) // Arrives just as the load is replaced.
        controller.abort()
        assert.equal(await loading, null)
        await flush()
        mock.timers.tick(60_000)
        await flush()
        assert.deepEqual(calls, started)
        assert.equal(ApiClient.apiKey, 'active-key')
        assert.ok(catalog.signal.aborted)
        assert.equal(api.signal?.aborted, delay ? true : undefined)
    }
}))

test('a slow catalog is joined by the API and the first success wins', withTimers(async () => {
    const direct = pendingLoad()
    const directLoad = direct.load('mainnet-key')
    mock.timers.tick(1_999)
    assert.deepEqual(direct.calls, [catalogCall])
    mock.timers.tick(1)
    assert.deepEqual(direct.calls, [catalogCall, 'mainnet-key'])
    direct.api.resolve({ source: 'api' })
    assert.equal((await directLoad).source, 'api')
    // The losing catalog finishes, which fills the CDN cache, but is not parsed.
    const parse = mock.method(JSON, 'parse')
    const response = Response.json({})
    direct.catalog.resolve(response)
    await flush()
    parse.mock.restore()
    assert.deepEqual([response.bodyUsed, direct.catalog.signal.aborted, parse.mock.callCount()], [true, false, 0])

    for (const apiFails of [false, true]) {
        const cached = pendingLoad()
        const cachedLoad = cached.load('mainnet-key')
        mock.timers.tick(2_000)
        if (apiFails) cached.api.resolve(null)
        await flush()
        cached.catalog.resolve(Response.json(compactSettings(catalogSettings)))
        assert.deepEqual((await cachedLoad).networks, catalogSettings.networks)
        assert.ok(cached.api.signal.aborted)
    }
}))

/** Answers the pending catalog request with a body the test sends by hand. */
async function startDownload(catalog) {
    let body
    catalog.resolve(new Response(new ReadableStream({ start: controller => { body = controller } })))
    await flush()
    const [first, ...rest] = JSON.stringify(compactSettings(catalogSettings)).match(/[^]{1,10}/g).map(part => new TextEncoder().encode(part))
    const send = async part => { body.enqueue(part); await flush() }
    return { body, first, rest, send }
}

test('a catalog that keeps downloading never triggers the API or the deadline', withTimers(async () => {
    const { load, calls, catalog } = pendingLoad()
    const loading = load('mainnet-key')
    const { body, first, rest, send } = await startDownload(catalog)
    assert.ok(rest.length * 4_999 > 60_000)
    for (const part of [first, ...rest]) {
        mock.timers.tick(4_999)
        await send(part)
    }
    body.close()
    assert.deepEqual((await loading).networks, catalogSettings.networks)
    assert.deepEqual(calls, [catalogCall])
}))

test('a stalled catalog download is joined by the API and can still win', withTimers(async () => {
    for (const winner of ['api', 'catalog']) {
        const { load, calls, catalog, api } = pendingLoad()
        const loading = load('mainnet-key')
        const { body, first, rest, send } = await startDownload(catalog)
        await send(first)
        mock.timers.tick(4_999)
        assert.deepEqual(calls, [catalogCall])
        mock.timers.tick(1)
        assert.deepEqual(calls, [catalogCall, 'mainnet-key'])
        assert.equal(catalog.signal.aborted, false)
        if (winner === 'api') {
            api.resolve({ source: 'api' })
            assert.equal((await loading).source, 'api')
        } else {
            for (const part of rest) await send(part)
            body.close()
            assert.deepEqual((await loading).networks, catalogSettings.networks)
        }
    }
}))

test('a load where the catalog and the API both hang fails after a minute without data', withTimers(async () => {
    for (const downloading of [false, true]) {
        const { load, catalog, api } = pendingLoad()
        let result = 'pending'
        load('mainnet-key').then(settings => { result = settings })
        if (downloading) {
            mock.timers.tick(1_000)
            const { first, send } = await startDownload(catalog)
            await send(first)
        }
        mock.timers.tick(59_999)
        await flush()
        assert.equal(result, 'pending')
        mock.timers.tick(1)
        await flush()
        assert.equal(result, null)
        assert.ok(catalog.signal.aborted && api.signal.aborted)
    }
}))

test('a hanging catalog and a failed API load end in failure', withTimers(async () => {
    const { load, calls, catalog, api } = pendingLoad()
    const loading = load('mainnet-key')
    mock.timers.tick(2_000)
    api.resolve(null)
    await flush()
    mock.timers.tick(27_999)
    assert.equal(catalog.signal.aborted, false)
    mock.timers.tick(1)
    assert.equal(await loading, null)
    assert.deepEqual(calls, [catalogCall, 'mainnet-key'])
}))

test('useSettings follows its API key and drops the previous load', async () => {
    const dom = new JSDOM('<!doctype html><div id="root"></div>')
    const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true }
    Object.assign(globalThis, globals)
    try {
        const { createRoot } = await import('react-dom/client')
        const loads = {}
        const { useSettings } = loadSource('helpers/getSettings/useSettings.ts', {
            react: React,
            './getClientSettings': {
                getClientSettings: (key, signal) => new Promise(resolve => { loads[key] = { signal, resolve } }),
            },
        })
        let state
        const Host = ({ apiKey }) => { state = useSettings(apiKey); return null }
        const root = createRoot(dom.window.document.getElementById('root'))
        const render = apiKey => React.act(() => root.render(React.createElement(Host, { apiKey })))
        const finish = key => React.act(async () => loads[key].resolve({ source: key }))

        await render('first')
        await finish('first')
        assert.deepEqual(state, { settings: { source: 'first' }, loading: false, error: null })
        await render('second')
        assert.deepEqual(state, { settings: null, loading: true, error: null })
        await render('third')
        assert.ok(loads.second.signal.aborted)
        await finish('third')
        await finish('second')
        assert.deepEqual(state, { settings: { source: 'third' }, loading: false, error: null })
        await React.act(() => root.unmount())
    } finally {
        dom.window.close()
        for (const key in globals) delete globalThis[key]
    }
})

test('overlapping settings loads each send their own API key', async () => {
    class ApiClient {
        constructor() {
            this.http = InitializeUnauthInstance()
            this.http.defaults.adapter = async config => ({
                data: { data: [{ name: config.headers['X-LS-APIKEY'], tokens: [] }] }, status: 200, headers: {}, config,
            })
        }
        request = async () => (await this.http('/')).data
        GetLSNetworksAsync = this.request
        GetSourceExchangesAsync = this.request
        GetRoutesAsync = this.request
    }
    const { InitializeUnauthInstance } = loadSource('lib/axiosInterceptor.ts', { './apiClients/layerSwapApiClient': { default: ApiClient } })
    const { getSettings } = loadSource('helpers/getSettings/getSettings.ts', {
        '../../lib/apiClients/layerSwapApiClient': { default: ApiClient },
        '../../lib/extendedRoutes/remoteFlags': { fetchExtendedRouteFlags: async () => undefined },
    })
    const loads = await Promise.all(['mainnet', 'testnet'].map(key => getSettings(key, { includeFeatureFlags: false })))
    loads.forEach((settings, index) => {
        const names = [settings.networks, settings.sourceExchanges, settings.sourceRoutes, settings.destinationRoutes].map(list => list[0].name)
        assert.deepEqual(names, Array(4).fill(['mainnet', 'testnet'][index]))
    })

    ApiClient.apiKey = ''
    await assert.rejects(new ApiClient().request(), /Api key is not provided/)
})

test('V1 settings cached by a host still inflate completely', () => {
    const token = { symbol: 'ETH', asset: 'ETH' }
    const network = { name: 'ETHEREUM_MAINNET', type: 'evm', tokens: [token] }
    const route = { name: network.name, source_rank: 1, tokens: [{ symbol: 'ETH', status: 'active' }], deposit_methods: ['wallet'] }
    // Without metadata of their own, unlisted V1 tokens and networks stay dropped.
    const unlisted = { symbol: 'BNBTiger', status: 'active' }
    const routes = [{ ...route, tokens: [unlisted, ...route.tokens] }, { ...route, name: 'NEW_MAINNET', tokens: [unlisted] }]
    const v1 = { ...emptySettings, __compressedSettingsV1: true, networks: [network], sourceRoutes: routes, destinationRoutes: routes }
    const inflated = { ...network, ...route, tokens: [{ ...token, status: 'active' }] }
    for (const settings of [v1, encodeSettings(v1)]) {
        const { networks, sourceRoutes, destinationRoutes } = inflateSettings(settings)
        assert.deepEqual(networks, [network])
        assert.deepEqual([sourceRoutes, destinationRoutes], [[inflated], [inflated]])
    }
})
