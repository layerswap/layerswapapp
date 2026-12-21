const { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } = require('next/constants')

/** One build identity for the browser telemetry and the deployed build. */
function resolveTelemetryRelease(env, productionBuild) {
    return env.NEXT_PUBLIC_TELEMETRY_RELEASE || env.VERCEL_GIT_COMMIT_SHA
        || env.GITHUB_SHA || env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA
        || (productionBuild ? 'unknown-release' : 'local')
}
/** API mode and NODE_ENV do not identify where an optimized build is deployed. */
function resolveTelemetryDeployment(env, productionBuild) {
    if (!productionBuild) return 'local'
    const target = [env.VERCEL_TARGET_ENV, env.NEXT_PUBLIC_VERCEL_TARGET_ENV,
        env.VERCEL_ENV, env.NEXT_PUBLIC_VERCEL_ENV].find(value => value?.trim())?.trim()
    return target === 'development' ? 'local' : target || 'unknown'
}

/** Shared public build settings; Axiom credentials remain server-only. */
function withTelemetry(config, phase, env = process.env) {
    const productionBuild = phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER
    const basePath = config.basePath || ''
    return {
        ...config,
        env: {
            ...config.env,
            NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: String(Boolean(env.AXIOM_TOKEN && env.AXIOM_DATASET)),
            NEXT_PUBLIC_TELEMETRY_RELEASE: resolveTelemetryRelease(env, productionBuild),
            NEXT_PUBLIC_TELEMETRY_DEPLOYMENT: resolveTelemetryDeployment(env, productionBuild),
            NEXT_PUBLIC_AXIOM_TELEMETRY_PATH: `${basePath}/api/axiom`,
            NEXT_PUBLIC_LOCAL_TELEMETRY_PATH: `${basePath}/api/local-telemetry`,
        },
    }
}

module.exports = { withTelemetry, resolveTelemetryRelease, resolveTelemetryDeployment }
