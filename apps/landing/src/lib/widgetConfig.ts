import type { WalletDefaults, WidgetConfig } from '@layerswap/widget-js'

export const widgetConfig: WidgetConfig = {
    apiKey: process.env.NEXT_PUBLIC_TRANSFER_API_KEY,
    version: 'mainnet',
    theme: { hidePoweredBy: true },
}

export const immutablePassportConfig = process.env.NEXT_PUBLIC_IMMUTABLE_CLIENT_ID
    && process.env.NEXT_PUBLIC_IMMUTABLE_PUBLISHABLE_KEY ? {
        clientId: process.env.NEXT_PUBLIC_IMMUTABLE_CLIENT_ID,
        publishableKey: process.env.NEXT_PUBLIC_IMMUTABLE_PUBLISHABLE_KEY,
        redirectUri: 'https://layerswap.io/imtblRedirect',
        logoutRedirectUri: 'https://layerswap.io/',
    } : undefined

export const walletDefaults: WalletDefaults = {
    ton: {
        tonApiKey: process.env.NEXT_PUBLIC_TON_API_KEY,
        manifestUrl: 'https://layerswap.io/app/tonconnect-manifest.json',
    },
    immutablePassport: immutablePassportConfig,
}
