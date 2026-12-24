import { LAYERSWAP_API_KEYS, resolveApiVersion } from '@layerswap/utils'

export const playgroundApiKey = process.env.NEXT_PUBLIC_API_KEY?.trim()
    || process.env.NEXT_PUBLIC_LAYERSWAP_API_KEY?.trim()
    || LAYERSWAP_API_KEYS.mainnet

export const playgroundApiVersion = resolveApiVersion(playgroundApiKey, process.env.NEXT_PUBLIC_API_VERSION)
