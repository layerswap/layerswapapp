import { defaultWalletConnectChainRegistry, type WalletConnectChainDefinition, type WalletConnectChainRegistry } from '@layerswap/wallet-core'
import { NetworkType, type LayerswapNetwork } from '@layerswap/widget-types'

export const name = 'Stellar'
export const id = 'stellar' as const
export const isStellarNetwork = (network: LayerswapNetwork) => network.type === NetworkType.Stellar
export const StellarWalletConnectChain = { Public: 'stellar:pubnet', Testnet: 'stellar:testnet' }
export const stellarWalletConnectChain: WalletConnectChainDefinition = { namespace: 'stellar', networkType: NetworkType.Stellar, explorerChainIds: [StellarWalletConnectChain.Public, StellarWalletConnectChain.Testnet] }
export const registerStellarWalletConnectChain = (registry: WalletConnectChainRegistry = defaultWalletConnectChainRegistry) => registry.register(stellarWalletConnectChain)

export const STELLAR_SESSION_KEY = 'layerswap:stellar-wallet'
