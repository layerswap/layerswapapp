import { withTelemetry } from '@layerswap/telemetry/config'
import { fileURLToPath } from "node:url"

const workspaceRoot = fileURLToPath(new URL("../..", import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  productionBrowserSourceMaps: true,
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  transpilePackages: ["@layerswap/telemetry", "@hugeicons/core-free-icons", "@hugeicons/react"],
  // GramJS uses instanceof checks across its own internal imports; bundling it
  // produces two class identities and breaks session validation.
  serverExternalPackages: ["telegram"],
}

if (process.env.NEXT_PUBLIC_APP_BASE_PATH) {
  nextConfig.basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH
}

export default phase => withTelemetry(nextConfig, phase, process.env)
