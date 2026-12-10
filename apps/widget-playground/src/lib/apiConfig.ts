import { AppSettings } from '@layerswap/widget/internal'

const { mainnet, testnet } = AppSettings.LayerswapApiKeys
export const playgroundApiKey = process.env.NEXT_PUBLIC_API_KEY?.trim()
    || process.env.NEXT_PUBLIC_LAYERSWAP_API_KEY?.trim()
    || mainnet

export const playgroundApiVersion = playgroundApiKey === testnet
    || (playgroundApiKey !== mainnet && process.env.NEXT_PUBLIC_API_VERSION === 'testnet')
    ? 'testnet'
    : 'mainnet'
