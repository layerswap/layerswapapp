export const LAYERSWAP_API_URL = 'https://api.layerswap.io'

export const LAYERSWAP_API_KEYS = {
    'mainnet': 'NDBxG+aon6WlbgIA2LfwmcbLU52qUL9qTnztTuTRPNSohf/VnxXpRaJlA5uLSQVqP8YGIiy/0mz+mMeZhLY4/Q',
    'testnet': 'Dz1jVir9WUD0gBWoGbOmS1oe5K4985SGptaZXjF4z9VVrvO5nC9q55h8TE/3CIESRxWdYVpPnz/H2BogL2eG+A'
}

/** The built-in keys select their network; a partner key follows the configured version. */
export const resolveApiVersion = (apiKey: string, configuredVersion?: string): 'mainnet' | 'testnet' => {
    if (apiKey === LAYERSWAP_API_KEYS.testnet) return 'testnet'
    if (apiKey === LAYERSWAP_API_KEYS.mainnet) return 'mainnet'
    return configuredVersion === 'testnet' || configuredVersion === 'sandbox' ? 'testnet' : 'mainnet'
}

let apiVersion = 'mainnet'

export const setApiVersion = (version: string) => {
    apiVersion = version
}

export const getApiVersion = () => apiVersion

export const isTestnetApi = () => apiVersion === 'testnet' || apiVersion === 'sandbox'
