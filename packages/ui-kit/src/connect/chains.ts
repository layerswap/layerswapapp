import { NetworkType, type LayerswapNetwork } from "@layerswap/widget-types"

/** A chain `<LayerswapConnect>` supports, in Layerswap's shared network shape. */
export type ConnectChain = LayerswapNetwork

/** Typed identity helper for declaring a chain. */
export const defineChain = <Chain extends ConnectChain>(chain: Chain): Chain => chain

/** The fields of a viem / wagmi `Chain` that `fromViemChain` reads. */
export type ViemChainLike = {
    id: number
    name: string
    nativeCurrency: { name: string; symbol: string; decimals: number }
    rpcUrls: { default: { http: readonly string[] } }
    blockExplorers?: { default: { url: string } }
    testnet?: boolean
}

/**
 * Maps a viem / wagmi chain to a chain `<LayerswapConnect>` accepts. `name`
 * defaults to `<CHAIN>_MAINNET` / `<CHAIN>_TESTNET`; pass Layerswap's own name
 * (e.g. `ARBITRUM_MAINNET`) when it has to match Layerswap networks.
 */
export function fromViemChain(chain: ViemChainLike, options: { name?: string; logo?: string } = {}): ConnectChain {
    const slug = chain.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')
    const explorer = chain.blockExplorers?.default.url.replace(/\/$/, '')
    const nodes = [...chain.rpcUrls.default.http]
    return {
        name: options.name ?? `${slug}_${chain.testnet ? 'TESTNET' : 'MAINNET'}`,
        display_name: chain.name,
        logo: options.logo,
        chain_id: String(chain.id),
        type: NetworkType.EVM,
        node_url: nodes[0] ?? '',
        nodes,
        transaction_explorer_template: explorer ? `${explorer}/tx/{0}` : '',
        account_explorer_template: explorer ? `${explorer}/address/{0}` : '',
        token: {
            symbol: chain.nativeCurrency.symbol,
            asset: chain.nativeCurrency.symbol,
            contract: null,
            decimals: chain.nativeCurrency.decimals,
        },
    }
}

/** Leaves out providers whose chain requirements or declared descriptor types do not match. */
export function providersForChains<Provider extends object>(providers: Provider[], chains: ConnectChain[]): Provider[] {
    const chainTypes = new Set<string>(chains.map(chain => chain.type))
    return providers.filter(provider => {
        const { requiresNetworkTypes, supportedNetworkTypes } = provider as {
            requiresNetworkTypes?: readonly string[]
            supportedNetworkTypes?: readonly string[]
        }
        const supportedTypes = requiresNetworkTypes ?? supportedNetworkTypes
        return !supportedTypes || supportedTypes.some(type => chainTypes.has(type))
    })
}
