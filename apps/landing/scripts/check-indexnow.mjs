import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { writeIndexNowKey } from './indexnow-key.js'
import { notifyIndexNow } from '../src/lib/networkSeo/indexNow.ts'

const key = 'indexnow-test-key'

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
    const post = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 202 }))
    let now = Date.now()
    t.mock.method(Date, 'now', () => now)
    const page = { title: 'Arbitrum Bridge' }
    process.env.VERCEL_ENV = 'preview'
    process.env.INDEXNOW_KEY = key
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
    now += 5 * 60 * 1000
    await notifyIndexNow('arbitrum', page)
    assert.equal(post.mock.callCount(), 1)
    await notifyIndexNow('arbitrum', changed)
    assert.equal(post.mock.callCount(), 2)
})

test('failed submissions do not break generation or mark the page as submitted', async t => {
    process.env.VERCEL_ENV = 'production'
    process.env.INDEXNOW_KEY = key
    const post = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 200 }))
    post.mock.mockImplementationOnce(async () => { throw new Error('timeout') })
    post.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }), 1)
    t.mock.method(console, 'warn', () => {})
    for (let i = 0; i < 4; i++) {
        await notifyIndexNow('base', { title: 'Base Bridge' })
    }
    assert.equal(post.mock.callCount(), 3)
})
