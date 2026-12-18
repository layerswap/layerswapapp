import type { NetworkRoute, NetworkWithTokens } from '@/models/Network'

export type NetworkPage = {
    id: string
    slug: string
    name: string
    logo: string | null
    tokens: { symbol: string; label: string; logo: string | null; contract: string | null; canSend: boolean; canReceive: boolean }[]
    canSend: boolean
    canReceive: boolean
}

const reservedSlugs = new Set(['sei', 'dai', 'starknet_usdc'])
const tokenOrder = new Map([['ETH', 0], ['USDC', 1], ['USDT', 2]])
const slugAliases: Record<string, string> = { SEI_MAINNET: 'sei-bridge' }

function networkSlug(id: string): string {
    return slugAliases[id] || id.replace(/_MAINNET$/, '').toLowerCase().replace(/_/g, '-')
}

function networkLogo(value: unknown): string | null {
    if (typeof value !== 'string' || !value.trim()) return null
    try {
        const url = new URL(value.trim())
        return url.protocol === 'https:' ? url.href : null
    } catch {
        return null
    }
}

export function buildNetworkCatalogue(
    networks: NetworkWithTokens[], sources: NetworkRoute[], destinations: NetworkRoute[],
): NetworkPage[] {
    const activeTokens = (routes: NetworkRoute[]) => new Map(routes.map(route =>
        [route.name, new Set(route.tokens.filter(token => token.status === 'active').map(token => token.symbol))]))
    const sourceTokens = activeTokens(sources)
    const destinationTokens = activeTokens(destinations)
    const slugs = new Set<string>()
    const pages: NetworkPage[] = []

    for (const network of networks) {
        if (!/^[A-Z0-9]+(?:[_-][A-Z0-9]+)*_MAINNET$/.test(network.name) || !network.tokens.length) continue
        const slug = networkSlug(network.name)
        if (reservedSlugs.has(slug) || slugs.has(slug)) continue
        slugs.add(slug)
        const tokens = Array.from(new Map(network.tokens.map(token => [token.symbol, token])).values()).map(token => ({
            symbol: token.symbol,
            label: token.display_asset?.trim() || token.asset?.trim() || token.symbol,
            logo: networkLogo(token.logo),
            contract: typeof token.contract === 'string' ? token.contract.trim() || null : null,
            canSend: sourceTokens.get(network.name)?.has(token.symbol) || false,
            canReceive: destinationTokens.get(network.name)?.has(token.symbol) || false,
        })).sort((a, b) => (tokenOrder.get(a.symbol) ?? 3) - (tokenOrder.get(b.symbol) ?? 3))
        pages.push({
            id: network.name, slug, name: network.display_name.trim(), logo: networkLogo(network.logo), tokens,
            canSend: tokens.some(token => token.canSend),
            canReceive: tokens.some(token => token.canReceive),
        })
    }
    if (!pages.length) throw new Error('Network catalogue has no eligible mainnet pages')
    return pages.sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export function transferInitialValues(network: NetworkPage): { to: string } | { from: string } | null {
    if (network.canReceive) return { to: network.id }
    if (network.canSend) return { from: network.id }
    return null
}

