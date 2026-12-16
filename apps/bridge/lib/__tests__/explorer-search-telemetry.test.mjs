import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { buildSync } from 'esbuild'

const compiled = buildSync({
    entryPoints: [fileURLToPath(new URL('../../../explorer/lib/apiClient.ts', import.meta.url))],
    bundle: true, platform: 'node', packages: 'external', external: ['./apiVersion', './telemetry'], write: false,
}).outputFiles[0].text

test('retries of one search report each outcome once and mark the first', async () => {
    const reported = []
    const loaded = { exports: {} }
    let respond
    vm.runInNewContext(compiled, {
        module: loaded, URL, fetch: async () => respond(),
        require: name => ({
            '@layerswap/utils': { LAYERSWAP_API_URL: 'https://api.example.invalid' },
            './apiVersion': { apiKey: 'key', explorerVersion: 'mainnet' },
            './telemetry': {
                queryType: () => 'hash',
                telemetry: { startOperation: (_operation, { page }) => (outcome, { first_outcome }) => reported.push(`${outcome} page ${page}${first_outcome ? ' first' : ''}`) },
            },
        })[name],
    })
    const search = (page = 1) => loaded.exports.apiClient.fetcher(`/explorer/0x1?page=${page}`).catch(() => {})
    const noMatch = () => Response.json({ error: { message: 'No swaps found' } }, { status: 400 })

    respond = noMatch
    await search()
    await search()
    respond = () => { throw new TypeError('Failed to fetch') }
    await search()
    await search()
    respond = () => Response.json({ data: [{}] })
    await search()
    respond = noMatch
    await search(2)
    assert.deepEqual(reported, ['empty page 1 first', 'failed page 1', 'succeeded page 1', 'empty page 2 first'])
})

test('each search result is its own page view under the shared route template', () => {
    const component = buildSync({
        entryPoints: [fileURLToPath(new URL('../../../explorer/components/Telemetry.tsx', import.meta.url))],
        bundle: true, platform: 'node', packages: 'external', external: ['@/lib/telemetry'], jsx: 'automatic', write: false,
    }).outputFiles[0].text
    const loaded = { exports: {} }
    let pathname
    vm.runInNewContext(component, {
        module: loaded,
        require: name => ({
            'react/jsx-runtime': { jsx: (_type, props) => props },
            'next/navigation': { usePathname: () => pathname },
            '@layerswap/telemetry/react': {},
            '@/lib/telemetry': { explorerRoute: () => '/[searchParam]' },
        })[name],
    })
    const keys = ['/0x1', '/0x2'].map(path => {
        pathname = path
        const { route, navigationKey } = loaded.exports.default()
        assert.equal(route, '/[searchParam]')
        return navigationKey
    })
    assert.notEqual(keys[0], keys[1])
})
