import { NetworkType, type WalletConnectConfig } from '@layerswap/widget-types'
import { stellarWalletConnectChain } from '@layerswap/wallet-stellar'
import { defineWalletDescriptor, type DefaultWalletDescriptor } from './defineWalletDescriptor'
import { readStorageJson } from './persistedSession'

const STELLAR_SESSION_KEY = 'layerswap:stellar-wallet'

type StellarPersistedSession = {
    walletId?: unknown
    address?: unknown
}

export function createStellarDescriptor(walletConnect?: WalletConnectConfig): DefaultWalletDescriptor {
    return defineWalletDescriptor({
        id: 'stellar',
        supportedNetworkTypes: [NetworkType.Stellar],
        name: 'Stellar',
        capabilities: walletConnect?.projectId ? {
            walletConnectRegistry: {
                networkTypes: [stellarWalletConnectChain.networkType],
            },
        } : undefined,
        hasPersistedSession: () => {
            const persisted = readStorageJson(STELLAR_SESSION_KEY) as StellarPersistedSession | undefined
            return typeof persisted?.walletId === 'string' && typeof persisted.address === 'string'
        },
        loadProvider: async () => {
            const mod = await import('@layerswap/wallet-stellar')
            return mod.createStellarProvider({ walletConnect })
        },
    })
}
