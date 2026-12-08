import { NetworkType, type LayerswapNetwork } from '@layerswap/widget-types'

export const name = 'Starknet'
export const id = 'starknet'
export const isStarknetNetwork = (network: LayerswapNetwork) => network.type === NetworkType.Starknet
