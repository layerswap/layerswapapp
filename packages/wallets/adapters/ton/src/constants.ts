import { isTestnetApi } from '@layerswap/utils'
import { NetworkType, type LayerswapNetwork } from '@layerswap/widget-types'

export const name = 'Ton'
export const id = 'ton'
export const supportsTonBalance = (network: LayerswapNetwork) => network.type === NetworkType.TON && !isTestnetApi()
