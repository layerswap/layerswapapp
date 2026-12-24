import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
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

test('SSR drops tokens missing from the network catalog and keeps their siblings sortable', () => {
    const bnb = { symbol: 'BNB', asset: 'BNB' }
    const usdc = { symbol: 'USDC', asset: 'USDC' }
    const missing = { symbol: 'BNBTiger', asset: 'BNBTiger' }
    const bsc = { name: 'BSC_MAINNET', tokens: [bnb, usdc] }
    const base = { name: 'BASE_MAINNET', tokens: [usdc] }
    const routes = [{ ...bsc, tokens: [usdc, missing, bnb] }, { ...base, tokens: [missing] }]
    const settings = { ...emptySettings, networks: [bsc, base], sourceRoutes: routes, destinationRoutes: routes }

    const resolved = inflateSettings(encodeSettingsForSSR(settings))
    for (const list of [resolved.sourceRoutes, resolved.destinationRoutes]) {
        const sorted = [...list[0].tokens].sort((a, b) => a.asset.localeCompare(b.asset))
        assert.deepEqual(sorted, [bnb, usdc])
        assert.deepEqual(list.map(route => route.name), ['BSC_MAINNET'])
    }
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

function clientSettings({ apiUrl = 'https://api.layerswap.io', catalog }) {
    const calls = []
    class ApiClient { static apiBaseEndpoint = apiUrl }
    const { getClientSettings } = loadSource('helpers/getSettings/getClientSettings.ts', {
        '@layerswap/utils': { LAYERSWAP_API_URL: 'https://api.layerswap.io', LAYERSWAP_API_KEYS: { mainnet: 'mainnet-key', testnet: 'testnet-key' } },
        '../../lib/apiClients/layerSwapApiClient': { default: ApiClient },
        '../../lib/extendedRoutes/remoteFlags': { fetchExtendedRouteFlags: async () => ({ polymarket: true }) },
        '../settingsCompression': { inflateSettings },
        './getSettings': { getSettings: async (key) => { calls.push(key); return { source: 'api' } } },
    })
    const load = async key => {
        const originalFetch = globalThis.fetch
        globalThis.fetch = async url => { calls.push(new URL(url).search); return catalog() }
        try { return await getClientSettings(key) } finally { globalThis.fetch = originalFetch }
    }
    return { load, calls, ApiClient }
}

test('built-in keys load the cached catalog and fall back to the API', async () => {
    const settings = { ...emptySettings, networks: [{ name: 'ETHEREUM_MAINNET', tokens: [] }] }
    const cached = clientSettings({ catalog: () => Response.json(compactSettings(settings)) })
    assert.deepEqual(await cached.load('testnet-key'), { ...settings, featureFlags: { polymarket: true } })
    assert.deepEqual(cached.calls, ['?version=testnet'])
    assert.equal(cached.ApiClient.apiKey, 'testnet-key')

    for (const catalog of [() => new Response(null, { status: 503 }), () => { throw new TypeError('blocked') }]) {
        const failed = clientSettings({ catalog })
        assert.deepEqual(await failed.load('mainnet-key'), { source: 'api', featureFlags: { polymarket: true } })
        assert.deepEqual(failed.calls, ['?version=mainnet', 'mainnet-key'])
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
