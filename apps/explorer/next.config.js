/** @type {import('next').NextConfig} */

const { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } = require('next/constants')
const { resolveTelemetryRelease, resolveTelemetryDeployment } = require('./lib/telemetry-release.cjs')

const REMOTE_PATTERNS = [
    { protocol: 'https', hostname: 'cdn.layerswap.io', }
]

const nextConfig = {
    reactStrictMode: true,
    images: {
        remotePatterns: REMOTE_PATTERNS,
    },
    transpilePackages: ['@layerswap/widget-types', '@layerswap/utils'],
}
if (process.env.NEXT_PUBLIC_APP_BASE_PATH) {
    nextConfig.basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH
}
module.exports = (phase) => {
    const productionBuild = phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER

    return {
        ...nextConfig,
        env: {
            NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED: String(Boolean(process.env.AXIOM_TOKEN && process.env.AXIOM_DATASET)),
            NEXT_PUBLIC_TELEMETRY_RELEASE: resolveTelemetryRelease(process.env, productionBuild),
            NEXT_PUBLIC_TELEMETRY_DEPLOYMENT: resolveTelemetryDeployment(process.env, productionBuild),
            NEXT_PUBLIC_AXIOM_TELEMETRY_PATH: `${process.env.NEXT_PUBLIC_APP_BASE_PATH || ''}/api/axiom`,
        },
        productionBrowserSourceMaps: true,
    }
}
