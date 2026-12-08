import { NetworkType } from '@layerswap/widget-types'
import { defineWalletDescriptor, type DefaultWalletDescriptor } from "./defineWalletDescriptor"
import { readStorageJson } from "./persistedSession"

/**
 * Tree-shake-safe stand-in for `createTronProvider`. Defers `tronweb` +
 * `validator` (a transitive 125 KB dep of tronweb) + `bignumber.js` +
 * `google-protobuf` schemas — ~775 KB parsed / ~165 KB gzip — out of the
 * host's entry chunk.
 */
export function createTronDescriptor(): DefaultWalletDescriptor {
    return defineWalletDescriptor({
        id: 'tron',
        supportedNetworkTypes: [NetworkType.Tron],
        name: 'Tron',
        hasPersistedSession: () => typeof readStorageJson('tronAdapterName') === 'string',
        loadProvider: async () => {
            const mod = await import('@layerswap/wallet-tron')
            return mod.createTronProvider()
        },
    })
}
