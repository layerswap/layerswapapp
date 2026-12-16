import { createTelemetry } from '@layerswap/telemetry/browser'
import { explorerVersion } from './apiVersion'

const basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ''

/** Search pages carry the searched address or hash in the path, so report the route template. */
export function explorerRoute(pathname: string): string {
    const path = (basePath && pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname).replace(/\/$/, '')
    return path === '' ? '/' : path === '/analytics' ? path : '/[searchParam]'
}

export type QueryType = 'address' | 'hash' | 'other'

/** Describes a search without its value. Long hex is a hash here, although Starknet addresses look the same. */
export function queryType(value: string): QueryType {
    if (/^0x[0-9a-f]{40}$/i.test(value)) return 'address'
    return /^0x[0-9a-f]{60,64}$/i.test(value) ? 'hash' : 'other'
}

export const telemetry = createTelemetry({
    app: 'layerswap-explorer',
    environment: explorerVersion === 'sandbox' ? 'testnet' : 'mainnet',
    normalizePath: explorerRoute,
})
