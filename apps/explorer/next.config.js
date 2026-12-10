/** @type {import('next').NextConfig} */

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
module.exports = nextConfig
