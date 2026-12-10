import assert from 'node:assert/strict'
import test from 'node:test'
import { buildConfig, phases } from './helpers/next-config.mjs'

const { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } = phases

// Exact snapshot: any added or removed route header must show up as a visible edit here.
const expectedRoutes = [
    { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }] },
]

async function routeHeaders(env, phase) {
    const config = await buildConfig(env, phase)
    assert.equal(typeof config.headers, 'function', `headers() must be defined under ${phase}`)
    // The config runs in a separate vm realm; re-materialise the plain data so strict
    // deep equality compares values rather than cross-realm prototypes.
    return JSON.parse(JSON.stringify(await config.headers()))
}

test('production build emits exactly the intended route headers', async () => {
    assert.deepEqual(await routeHeaders({}, PHASE_PRODUCTION_BUILD), expectedRoutes)
})

test('route headers do not depend on the Next phase', async () => {
    const perPhase = await Promise.all(
        [PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER].map(phase => routeHeaders({}, phase)),
    )
    for (const routes of perPhase) assert.deepEqual(routes, perPhase[0])
})

test('the browser flag follows the server opt-in and valid Axiom credentials', () => {
    const credentials = { AXIOM_TOKEN: 'token', AXIOM_DATASET: 'frontend' }
    const browserEnv = env => buildConfig(env).env
    assert.equal(browserEnv(credentials).NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED, 'false')
    assert.equal(browserEnv({ AXIOM_INGESTION_ENABLED: 'true' }).NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED, 'false')
    assert.equal(browserEnv({ ...credentials, AXIOM_INGESTION_ENABLED: 'true', AXIOM_EDGE: 'invalid' }).NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED, 'false')
    assert.equal(browserEnv({ ...credentials, NEXT_PUBLIC_TELEMETRY_PROVIDER: 'axiom' }).NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED, 'true')
    assert.equal(browserEnv({ ...credentials, NEXT_PUBLIC_TELEMETRY_PROVIDER: 'axiom', AXIOM_INGESTION_ENABLED: 'false' }).NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED, 'false')

    const enabled = browserEnv({ ...credentials, AXIOM_INGESTION_ENABLED: 'true' })
    assert.equal(enabled.NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED, 'true')
    assert.equal(Object.hasOwn(enabled, 'AXIOM_TOKEN'), false)
    assert.equal(Object.hasOwn(enabled, 'AXIOM_DATASET'), false)
})
