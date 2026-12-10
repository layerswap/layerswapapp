import type { LayerswapNetwork } from '@layerswap/widget-types'
import { isWalletProviderDescriptor, type WalletProviderEntry } from '@/types/wallet'

type NetworkRef = Pick<LayerswapNetwork, 'name' | 'type'>

export const networkNamesOfType = (networks: readonly NetworkRef[], ...types: readonly string[]): string[] =>
    networks.filter(network => types.includes(network.type)).map(network => network.name)

/** Returns true only when the network names differ from the previously accepted list. */
export function createNetworkNamesGate() {
    let key = ''
    return (networks: readonly Pick<LayerswapNetwork, 'name'>[]): boolean => {
        const next = networks.map(network => network.name).join('|')
        if (next === key) return false
        key = next
        return true
    }
}

/** Leaves out providers whose required or declared network types are missing from `networks`. */
export function providersForChains<Entry extends WalletProviderEntry<any>>(providers: Entry[], networks: readonly Pick<LayerswapNetwork, 'type'>[]): Entry[] {
    const networkTypes = new Set<string>(networks.map(network => network.type))
    return providers.filter(provider => {
        const types = isWalletProviderDescriptor(provider)
            ? provider.supportedNetworkTypes
            : 'requiresNetworkTypes' in provider ? provider.requiresNetworkTypes : undefined
        return !types || types.some(type => networkTypes.has(type))
    })
}
