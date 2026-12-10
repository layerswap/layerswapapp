import { LAYERSWAP_API_KEYS, LAYERSWAP_API_URL } from '@layerswap/utils'

export const bridgeApiUrl = LAYERSWAP_API_URL
export const bridgeApiKey = process.env.NEXT_PUBLIC_API_KEY?.trim() || LAYERSWAP_API_KEYS.mainnet

export function getBridgeApiKey(app: unknown): string {
    if (typeof app !== 'string') return bridgeApiKey
    const apiKeys = JSON.parse(process.env.API_KEYS || '{}')
    if (!apiKeys || !Object.hasOwn(apiKeys, app)) return bridgeApiKey
    const key = apiKeys[app]
    return typeof key === 'string' && key.trim() ? key.trim() : bridgeApiKey
}

export function getBridgeApiVersion(apiKey = bridgeApiKey): 'mainnet' | 'testnet' {
    if (apiKey === LAYERSWAP_API_KEYS.testnet) return 'testnet'
    // Custom partner keys still honor an explicitly configured widget version.
    return apiKey !== LAYERSWAP_API_KEYS.mainnet && process.env.NEXT_PUBLIC_API_VERSION === 'testnet' ? 'testnet' : 'mainnet'
}
