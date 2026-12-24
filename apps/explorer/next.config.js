const { withTelemetry } = require('@layerswap/telemetry/config')

/** @type {import('next').NextConfig} */

const REMOTE_PATTERNS = [
    { protocol: 'https', hostname: 'cdn.layerswap.io', }
]

const nextConfig = {
    reactStrictMode: true,
    productionBrowserSourceMaps: true,
    images: {
        remotePatterns: REMOTE_PATTERNS,
    },
    transpilePackages: ['@layerswap/telemetry', '@layerswap/widget-types', '@layerswap/utils'],
}
if (process.env.NEXT_PUBLIC_APP_BASE_PATH) {
    nextConfig.basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH
}
module.exports = phase => withTelemetry(nextConfig, phase, process.env)
