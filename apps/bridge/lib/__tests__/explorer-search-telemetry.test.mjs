import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { buildSync } from 'esbuild'

const compiled = buildSync({
    entryPoints: [fileURLToPath(new URL('../../../explorer/lib/apiClient.ts', import.meta.url))],
    bundle: true, platform: 'node', packages: 'external', external: ['./apiVersion', './telemetry'], write: false,
}).outputFiles[0].text

function loadClient(respond = async () => Response.json({ data: [] })) {
    const reported = []
    function startOperation(operation, attributes) {
        return (outcome, extra) => reported.push({ operation, ...attributes, outcome, ...extra })
    }
    const loaded = { exports: {} }
    vm.runInNewContext(compiled, {
        module: loaded, URL, fetch: respond,
        require: name => ({
            '@layerswap/utils': { LAYERSWAP_API_URL: 'https://api.example.invalid' },
            './apiVersion': { apiKey: 'key', explorerVersion: 'prod' },
            './telemetry': { queryType: () => 'other', telemetry: { startOperation } },
        })[name],
    })
    return { ...loaded.exports, reported }
}

test('search text stays in one path segment and cannot supply telemetry attributes', async () => {
    const { apiClient, buildSearchPath, reported } = loadClient()
    const value = 'analytics?page=private-search&period=private-period#fragment/part'
    const path = buildSearchPath(value, 2)
    const url = new URL(path, 'https://api.example.invalid')
    assert.equal(decodeURIComponent(url.pathname.split('/').at(-1)), value)
    assert.deepEqual(url.searchParams.getAll('page'), ['2'])
    assert.equal(url.searchParams.get('version'), 'prod')
    await apiClient.fetcher(path)
    assert.equal(reported[0].operation, 'swap_search')
    assert.equal(reported[0].page, '2')
    assert.doesNotMatch(JSON.stringify(reported), /private-/)
})

test('only page numbers and supported analytics periods are reported', async () => {
    const { apiClient, reported } = loadClient()
    await apiClient.fetcher('/explorer/test?page=private-search')
    await apiClient.fetcher('/explorer/test?page=2&page=1')
    await apiClient.fetcher('/explorer/analytics?period=private-period')
    await apiClient.fetcher('/explorer/analytics?period=7d')
    assert.equal(reported[0].page, undefined)
    assert.equal(reported[1].page, undefined)
    assert.equal(reported[2].period, undefined)
    assert.equal(reported[3].period, '7d')
    assert.doesNotMatch(JSON.stringify(reported), /private-/)
})

test('retries of one search report each outcome once and mark the first', async () => {
    let respond
    const { apiClient, buildSearchPath, reported } = loadClient(async () => respond())
    const search = (page = 1) => apiClient.fetcher(buildSearchPath('0x1', page)).catch(() => {})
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
    const outcomes = reported.map(({ outcome, page, first_outcome }) => `${outcome} page ${page}${first_outcome ? ' first' : ''}`)
    assert.deepEqual(outcomes, ['empty page 1 first', 'failed page 1', 'succeeded page 1', 'empty page 2 first'])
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
