import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

// Exercise real server rendering against a local API fixture, without live credentials.
// Run with: node scripts/check-maintenance.mjs (uses .next; stop other Next processes first).
const root = fileURLToPath(new URL('..', import.meta.url))
const token = { symbol: 'ETH', logo: '/favicon/favicon.svg', decimals: 18, price_in_usd: 2000 }
const routes = Array.from({ length: 12 }, (_, index) => ({
    name: `network_${index}`, display_name: `Network ${index}`, logo: '/favicon/favicon.svg', tokens: [token],
}))
let scenario = {}
const requestedEndpoints = new Set()

const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))
const close = server => new Promise(resolve => {
    server.closeAllConnections()
    server.close(resolve)
})

const api = createServer((request, response) => {
    const endpoint = new URL(request.url, 'http://localhost').pathname.split('/').pop()
    requestedEndpoints.add(endpoint)
    const override = scenario[endpoint]
    if (override === 'timeout') return
    response.statusCode = override?.status || 200
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify(override?.body ?? { data: endpoint === 'source_exchanges' ? [] : routes }))
})

const apiPort = await listen(api)
process.env.NEXT_PUBLIC_LS_API = `http://127.0.0.1:${apiPort}`
process.env.NEXT_PUBLIC_API_KEY = 'maintenance-test'
process.env.API_KEYS = '{}'
process.env.NEXT_PUBLIC_MAINTANANCE = 'false'
process.env.NEXT_TELEMETRY_DISABLED = '1'

const reservation = createServer()
const port = await listen(reservation)
await close(reservation)
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd: root,
    env: { ...process.env, NODE_ENV: 'development' },
    stdio: ['ignore', 'pipe', 'pipe'],
})
let output = ''
app.stdout.on('data', chunk => { output += chunk })
app.stderr.on('data', chunk => { output += chunk })
const stopped = new Promise(resolve => app.once('exit', resolve))

try {
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Next.js startup timed out')), 60_000)
        app.once('error', reject)
        app.once('exit', () => { clearTimeout(timeout); reject(new Error('Next.js exited before becoming ready')) })
        app.stdout.on('data', () => {
            if (output.includes('Ready in')) { clearTimeout(timeout); resolve() }
        })
    })

    async function check(name, overrides, maintenance, path = '/') {
        scenario = overrides
        requestedEndpoints.clear()
        const response = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(60_000) })
        const html = await response.text()
        assert.equal(response.status, maintenance ? 503 : 200, `${name}: HTTP status`)
        assert.equal(html.includes('Maintenance in progress'), maintenance, `${name}: maintenance content`)
        if (maintenance) {
            assert.match(response.headers.get('cache-control'), /no-store/, `${name}: no cached outage`)
            assert.equal(response.headers.get('retry-after'), '60', `${name}: retry hint`)
            assert.ok(!html.includes('Send from'), `${name}: widget is not rendered`)
        } else if (path === '/') {
            assert.ok(html.includes('Send from'), `${name}: widget rendered`)
        }
        console.log(`PASS: ${name}`)
        return html
    }

    for (const [path, action] of [['/', 'launch_app'], ['/deposit', 'chat_with_us']]) {
        const html = await check(`healthy API on ${path}`, {}, false, path)
        const hero = html.match(/<h1\b[\s\S]*?<\/a>/)?.[0]
        assert.ok(hero?.includes(`data-telemetry-action="${action}"`), `${path}: heading and primary link in server HTML`)
        assert.doesNotMatch(hero, /style="[^"]*opacity:\s*0(?:[;"\s])/i, `${path}: no inline opacity waiting for hydration`)
    }
    const previewTokens = Array.from({ length: 6 }, (_, index) => ({
        ...token, symbol: `TOKEN_${index}`, decimals: index, price_in_usd: index * 10,
    }))
    const fullRoute = {
        ...routes[0],
        node_url: 'https://example.com/rpc',
        tokens: previewTokens.map(item => ({ ...item, contract: 'unused', precision: 4 })),
    }
    const previewHtml = await check('homepage with full route metadata', {
        sources: { body: { data: [fullRoute, routes[1]] } },
        destinations: { body: { data: [routes[2], fullRoute] } },
    }, false)
    const nextData = previewHtml.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)
    assert.ok(nextData, 'homepage includes Next.js page data')
    const previewRoute = { ...routes[0], tokens: previewTokens }
    assert.deepEqual(JSON.parse(nextData[1]).props.pageProps.settings, {
        networkCount: routes.length,
        sourceRoutes: [previewRoute, routes[1]],
        destinationRoutes: [routes[2], previewRoute],
    }, 'keep every preview token in order and omit unused API fields')
    assert.deepEqual(requestedEndpoints, new Set(['networks', 'sources', 'destinations']))
    console.log('PASS: compact homepage settings without an exchange lookup')
    await check('HTTP maintenance response', { networks: { status: 503, body: { error: { code: 'MAINTENANCE' } } } }, true)
    await check('API error with data', { destinations: { body: { data: routes, error: { code: 'MAINTENANCE' } } } }, true)
    for (const endpoint of ['networks', 'sources', 'destinations']) {
        await check(`empty ${endpoint}`, { [endpoint]: { body: { data: [] } } }, true)
        await check(`missing ${endpoint}`, { [endpoint]: { body: {} } }, true)
        await check(`malformed ${endpoint}`, { [endpoint]: { body: { data: {} } } }, true)
        await check(`null entry in ${endpoint}`, { [endpoint]: { body: { data: [null] } } }, true)
    }
    await check('routes without tokens', { sources: { body: { data: [{ ...routes[0], tokens: [] }] } } }, true)
    await check('malformed token', { destinations: { body: { data: [{ ...routes[0], tokens: [null] }] } } }, true)
    await check('malformed route label', { sources: { body: { data: [{ ...routes[0], display_name: null }] } } }, true)
    await check('small valid route lists', {
        sources: { body: { data: [routes[0]] } },
        destinations: { body: { data: [routes[1]] } },
    }, false)
    await check('single network without alternate animation candidates', {
        networks: { body: { data: [routes[0]] } },
        sources: { body: { data: [routes[0]] } },
        destinations: { body: { data: [routes[0]] } },
    }, false)
    await check('skip tokenless routes when usable routes remain', {
        sources: { body: { data: [{ ...routes[0], tokens: [] }, routes[1]] } },
    }, false)
    await check('API timeout', { sources: 'timeout' }, true)
    await check('deposit page uses maintenance fallback', { destinations: { body: { data: [] } } }, true, '/deposit')
    await check('recovery after outage', {}, false)
    console.log('Maintenance and recovery checks passed.')
} catch (error) {
    console.error(output.slice(-6000))
    throw error
} finally {
    app.kill('SIGTERM')
    const forceStop = setTimeout(() => app.kill('SIGKILL'), 10_000)
    await stopped
    clearTimeout(forceStop)
    await close(api)
}
