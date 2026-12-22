import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const root = new URL('../../', import.meta.url)
const ENV = {
    POLYMARKET_BUILDER_API_KEY: 'key',
    POLYMARKET_BUILDER_SECRET: Buffer.from('secret').toString('base64'),
    POLYMARKET_BUILDER_PASSPHRASE: 'passphrase',
}
const QUOTA_ERROR = '{"error":"quota exceeded: 0 units remaining, resets in 30279 seconds"}'

function load(path, imports, globals) {
    const compiled = ts.transpileModule(readFileSync(new URL(path, root), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    const exports = {}
    vm.runInNewContext(compiled, {
        exports, Buffer, URLSearchParams, console: { error() {} }, process: { env: ENV }, ...globals,
        require: name => name in imports ? imports[name] : require(name),
    })
    return exports
}

function setup() {
    const clock = { now: 1_000_000 }
    const entries = new Map()
    const cache = {
        async get(key) {
            const entry = entries.get(key)
            return entry && clock.now < entry.expiresAt ? entry.value : null
        },
        async set(key, value, { ttl }) { entries.set(key, { value, expiresAt: clock.now + ttl * 1000 }) },
    }
    let upstream = { status: 200, body: '{"nonce":"37"}' }
    const globals = {
        Date: { now: () => clock.now },
        fetch: async () => new Response(upstream.body, { status: upstream.status, headers: { 'content-type': 'application/json' } }),
    }
    const quota = load('lib/polymarket/relayerQuota.ts', { '@vercel/functions': { getCache: () => cache } }, globals)
    const flags = load('flags.ts', {
        'flags/next': { flag: () => async () => true },
        '@flags-sdk/vercel': { vercelAdapter: () => ({}) },
        './lib/polymarket/relayerQuota': quota,
    }, globals)
    const { default: relay } = load('pages/api/polymarket/relay.ts', {
        '@layerswap/wallet-evm/polymarket-protocol': {
            POLYMARKET_RELAYER_URL: 'https://relayer.test',
            PROVIDER_DISABLED_CODE: 'provider_disabled',
            isRelayerSubmittable: () => true,
        },
        '../../../flags': flags,
        '../../../lib/polymarket/validateRelaySubmit': { validateRelaySubmitRequest: () => ({ ok: true }) },
        '../../../lib/polymarket/relayerQuota': quota,
    }, globals)

    const call = async req => {
        const res = {
            statusCode: 200, headers: {},
            setHeader(name, value) { this.headers[name] = value },
            status(code) { this.statusCode = code; return this },
            json(body) { this.body = JSON.parse(JSON.stringify(body)); return this },
            send(body) { this.body = JSON.parse(body); return this },
            end() { return this },
        }
        await relay({ headers: {}, socket: {}, ...req }, res)
        return res
    }
    return {
        clock, quota, call,
        setUpstream: value => { upstream = value },
        enabled: () => flags.resolveExtendedRouteFlags({}).then(f => f.polymarket),
        submit: () => call({ method: 'POST', body: { action: 'submit', request: { type: 'WALLET' } } }),
        nonce: () => call({ method: 'GET', query: { action: 'nonce', address: '0xabc', type: 'WALLET' } }),
    }
}

test('a quota-exceeded relayer reply hides Polymarket until the quota resets', async () => {
    const t = setup()
    assert.equal(await t.enabled(), true)

    t.setUpstream({ status: 429, body: QUOTA_ERROR })
    const submitted = await t.submit()
    assert.equal(submitted.statusCode, 503)
    assert.deepEqual(submitted.body, { error: 'provider_disabled' })
    assert.equal(submitted.headers['Retry-After'], '30279')

    t.setUpstream({ status: 200, body: '{"nonce":"37"}' })
    assert.equal(await t.enabled(), false)
    const blocked = await t.nonce()
    assert.equal(blocked.statusCode, 404)
    assert.deepEqual(blocked.body, { error: 'provider_disabled' })

    t.clock.now += 30_279_000
    assert.equal(await t.enabled(), true)
    const resumed = await t.nonce()
    assert.equal(resumed.statusCode, 200)
    assert.deepEqual(resumed.body, { nonce: '37' })
})

test('quota pauses are read only from quota errors and are bounded', () => {
    const { quotaPauseSeconds } = setup().quota
    assert.equal(quotaPauseSeconds(QUOTA_ERROR), 30279)
    assert.equal(quotaPauseSeconds('{"error":"quota exceeded"}'), 600)
    assert.equal(quotaPauseSeconds('quota exceeded: resets in 999999 seconds'), 86400)
    assert.equal(quotaPauseSeconds('{"error":"invalid signature"}'), undefined)
})
