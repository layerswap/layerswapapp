import { isTestnetApi } from '@layerswap/utils'
import { NetworkType, type LayerswapNetwork } from '@layerswap/widget-types'

export const name = 'Tron'
export const id = 'tron'
export const supportsTronBalance = (network: LayerswapNetwork) => network.type === NetworkType.Tron && !isTestnetApi()
