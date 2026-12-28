import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { getCache } from '@vercel/functions'
import { writeIndexNowKey } from './indexnow-key.js'
import { notifyIndexNow } from '../src/lib/networkSeo/indexNow.ts'

process.env.RUNTIME_CACHE_DISABLE_BUILD_CACHE = 'true'
const key = 'indexnow-test-key'
const minute = 60_000
let testDay = 0

function mockIndexNow(t) {
    process.env.VERCEL_ENV = 'production'
    process.env.INDEXNOW_KEY = key
    process.env.INDEXNOW_STORE_ID = 'store_testing'
    process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test_only'
    t.mock.method(console, 'warn', () => {})
    // Start each test after all cooldowns from earlier tests have expired.
    testDay += 1
    let now = Date.UTC(2026, 0, testDay)
    t.mock.method(Date, 'now', () => now)
    const post = t.mock.fn(async () => new Response(null, { status: 202 }))
    const store = { value: null, etag: null }
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (url === 'https://api.indexnow.org/indexnow') {
            return post(url, options)
        }
        if (options.method === 'GET') {
            assert.equal(new URL(url).searchParams.get('cache'), '0')
            return store.value === null
                ? new Response(null, { status: 404 })
                : new Response(store.value, { headers: { etag: store.etag } })
        }
        assert.equal(options.method, 'PUT')
        const headers = new Headers(options.headers)
        if (headers.get('x-allow-overwrite') === '0' && store.etag) {
            return Response.json({ error: { code: 'bad_request' } }, { status: 400 })
        }
        if (headers.has('x-if-match') && headers.get('x-if-match') !== store.etag) {
            return Response.json({ error: { code: 'precondition_failed' } }, { status: 412 })
        }
        store.value = options.body
        store.etag = `version-${store.value}`
        return Response.json({ etag: store.etag })
    })
    return { post, store, advance(ms) { now += ms } }
}

test('the production build publishes only the current key, with no trailing newline', t => {
    const appDir = mkdtempSync(join(tmpdir(), 'indexnow-'))
    const dir = join(appDir, 'public')
    mkdirSync(dir)
    t.after(() => rmSync(appDir, { recursive: true, force: true }))
    writeFileSync(join(dir, 'unrelated.txt'), 'unrelated')
    process.env.VERCEL_ENV = 'production'
    process.env.INDEXNOW_KEY = ` ${key}\n`
    writeIndexNowKey(appDir)
    writeIndexNowKey(appDir)
    assert.equal(readFileSync(join(dir, `${key}.txt`), 'utf8'), key)

    process.env.INDEXNOW_KEY = 'replacement-key'
    writeIndexNowKey(appDir)
    assert.deepEqual(readdirSync(dir).sort(), ['replacement-key.txt', 'unrelated.txt'])
    process.env.VERCEL_ENV = 'preview'
    writeIndexNowKey(appDir)
    assert.deepEqual(readdirSync(dir), ['unrelated.txt'])

    process.env.VERCEL_ENV = 'production'
    process.env.INDEXNOW_KEY = 'unrelated'
    assert.throws(() => writeIndexNowKey(appDir), { code: 'EEXIST' })
    assert.equal(readFileSync(join(dir, 'unrelated.txt'), 'utf8'), 'unrelated')
    process.env.INDEXNOW_KEY = '../invalid'
    assert.throws(() => writeIndexNowKey(appDir), /INDEXNOW_KEY/)
})

test('only new or changed production pages notify IndexNow', async t => {
    const { post, advance } = mockIndexNow(t)
    const page = { title: 'Arbitrum Bridge' }
    process.env.VERCEL_ENV = 'preview'
    await notifyIndexNow('arbitrum', page)
    process.env.VERCEL_ENV = 'production'
    delete process.env.INDEXNOW_KEY
    await notifyIndexNow('arbitrum', page)
    assert.equal(post.mock.callCount(), 0)

    process.env.INDEXNOW_KEY = key
    await Promise.all([notifyIndexNow('arbitrum', page), notifyIndexNow('arbitrum', page)])
    assert.equal(post.mock.callCount(), 1)
    const [endpoint, request] = post.mock.calls[0].arguments
    assert.equal(endpoint, 'https://api.indexnow.org/indexnow')
    assert.equal(request.method, 'POST')
    assert.deepEqual(JSON.parse(request.body), {
        host: 'layerswap.io', key, urlList: ['https://layerswap.io/transfer/arbitrum'],
    })

    const changed = { ...page, routes: ['base'] }
    await notifyIndexNow('arbitrum', changed)
    advance(5 * minute)
    await notifyIndexNow('arbitrum', page)
    assert.equal(post.mock.callCount(), 1)
    await notifyIndexNow('arbitrum', changed)
    assert.equal(post.mock.callCount(), 2)
})

test('a missing store or unreadable deadline skips submission until the next healthy refresh', async t => {
    const { post, store } = mockIndexNow(t)
    const page = { title: 'Optimism' }
    delete process.env.INDEXNOW_STORE_ID
    await notifyIndexNow('optimism', page)
    process.env.INDEXNOW_STORE_ID = 'store_testing'
    store.value = 'invalid'
    store.etag = 'bad-version'
    await notifyIndexNow('optimism', page)
    assert.equal(post.mock.callCount(), 0)
    store.value = String(Date.now() - minute)
    await notifyIndexNow('optimism', page)
    assert.equal(post.mock.callCount(), 1)
})

test('timeouts and server errors can retry on the next refresh', async t => {
    const { post } = mockIndexNow(t)
    post.mock.mockImplementationOnce(async () => { throw new Error('timeout') })
    post.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }), 1)
    for (let i = 0; i < 4; i++) {
        await notifyIndexNow('base', { title: 'Base Bridge' })
    }
    assert.equal(post.mock.callCount(), 3)
})

test('a 403 pauses the page and preserves only its last accepted fingerprint', async t => {
    const { post, advance } = mockIndexNow(t)
    const accepted = { title: 'Solana' }
    const rejected = { title: 'Solana Bridge' }
    await notifyIndexNow('solana', accepted)
    advance(5 * minute)
    post.mock.mockImplementationOnce(async () => new Response(null, { status: 403 }))
    await notifyIndexNow('solana', rejected)
    advance(5 * minute - 1)
    await notifyIndexNow('solana', { title: 'New routes' })
    assert.equal(post.mock.callCount(), 2)
    await notifyIndexNow('polygon', { title: 'Polygon' })
    assert.equal(post.mock.callCount(), 3, 'other 4xx rejections stay page-specific')
    advance(1)
    await notifyIndexNow('solana', accepted)
    assert.equal(post.mock.callCount(), 3)
    await notifyIndexNow('solana', rejected)
    assert.equal(post.mock.callCount(), 4)
})

test('a 429 on Arbitrum pauses Base across instances until the host deadline', async t => {
    const { post, store, advance } = mockIndexNow(t)
    const otherInstance = await import('../src/lib/networkSeo/indexNow.ts?base')
    const arbitrum = { title: 'Updated Arbitrum routes' }
    const base = { title: 'Updated Base routes' }
    post.mock.mockImplementationOnce(async () => new Response(null, {
        status: 429, headers: { 'Retry-After': '600' },
    }))
    await notifyIndexNow('arbitrum', arbitrum)
    advance(6 * minute)
    await otherInstance.notifyIndexNow('base', base)
    assert.equal(post.mock.callCount(), 1, 'the shared cooldown blocks a different page')

    store.value = null
    store.etag = null
    advance(4 * minute - 1)
    await notifyIndexNow('base', base)
    await otherInstance.notifyIndexNow('base', base)
    assert.equal(post.mock.callCount(), 1, 'both instances retain the deadline during a cache miss')

    advance(1)
    await otherInstance.notifyIndexNow('base', base)
    await notifyIndexNow('arbitrum', arbitrum)
    assert.equal(post.mock.callCount(), 3, 'both pages can submit at the deadline')
})

for (const [scenario, existing, firstDelay, secondDelay] of [
    ['longer first on creation', false, 600, null],
    ['longer first on update', true, 600, null],
    ['shorter first on update', true, null, 600],
]) {
    test(`overlapping 429s keep the longest host deadline, ${scenario}`, async t => {
        const { post, store, advance } = mockIndexNow(t)
        if (existing) {
            store.value = String(Date.now() - minute)
            store.etag = 'old-version'
        }
        const first = await import('../src/lib/networkSeo/indexNow.ts?first-writer')
        const second = await import('../src/lib/networkSeo/indexNow.ts?second-writer')
        const bothStarted = Promise.withResolvers()
        const requests = new Map()
        post.mock.mockImplementation((_url, options) => {
            const [page] = JSON.parse(options.body).urlList
            const request = Promise.withResolvers()
            requests.set(page, request)
            if (requests.size === 2) {
                bothStarted.resolve()
            }
            return request.promise
        })
        function rejectPage(slug, delay) {
            const headers = delay ? { 'Retry-After': String(delay) } : {}
            requests.get(`https://layerswap.io/transfer/${slug}`).resolve(new Response(null, { status: 429, headers }))
        }

        const arbitrum = first.notifyIndexNow('arbitrum', { routes: ['base', scenario] })
        const base = second.notifyIndexNow('base', { routes: ['arbitrum', scenario] })
        await bothStarted.promise
        rejectPage('arbitrum', firstDelay)
        await arbitrum
        rejectPage('base', secondDelay)
        await base
        assert.equal(Number(store.value), Date.now() + 10 * minute)

        const third = await import(`../src/lib/networkSeo/indexNow.ts?reader=${testDay}`)
        post.mock.mockImplementation(async () => new Response(null, { status: 202 }))
        advance(6 * minute)
        await third.notifyIndexNow('solana', { routes: ['base', scenario] })
        assert.equal(post.mock.callCount(), 2)
        advance(4 * minute)
        await third.notifyIndexNow('solana', { routes: ['base', scenario] })
        assert.equal(post.mock.callCount(), 3)
    })
}

test('429 responses honor Retry-After with a five-minute minimum across instances', async t => {
    const { post, advance } = mockIndexNow(t)
    const otherInstance = await import('../src/lib/networkSeo/indexNow.ts?other-instance')
    for (const [slug, header, minutes] of [
        ['fuel', new Date(Date.now() + 20 * minute).toUTCString(), 20],
        ['ton', '600', 10],
        ['sei', '60', 5],
        ['starknet', 'invalid', 5],
    ]) {
        const calls = post.mock.callCount()
        const headers = { 'Retry-After': header }
        post.mock.mockImplementationOnce(async () => new Response(null, { status: 429, headers }))
        await notifyIndexNow(slug, { slug })
        advance(minutes * minute - 1)
        await otherInstance.notifyIndexNow(slug, { slug })
        assert.equal(post.mock.callCount(), calls + 1, slug)
        advance(1)
        await otherInstance.notifyIndexNow(slug, { slug })
        assert.equal(post.mock.callCount(), calls + 2, slug)
    }
})

test('a warm instance keeps its cooldown and fingerprint through missing or stale cache reads', async t => {
    const { post, advance } = mockIndexNow(t)
    const cache = getCache({ namespace: 'indexnow' })
    const changed = { title: 'Updated Ethereum Bridge' }
    await notifyIndexNow('ethereum', { title: 'Ethereum Bridge' })
    const original = await cache.get('ethereum')
    await cache.delete('ethereum')
    advance(minute)
    await notifyIndexNow('ethereum', changed)
    assert.equal(post.mock.callCount(), 1)

    advance(4 * minute)
    await notifyIndexNow('ethereum', changed)
    await cache.set('ethereum', original)
    advance(5 * minute)
    await notifyIndexNow('ethereum', changed)
    await cache.delete('ethereum')
    await notifyIndexNow('ethereum', changed)
    assert.equal(post.mock.callCount(), 2)
})
