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

module.exports = { resolveTelemetryRelease, resolveTelemetryDeployment }
