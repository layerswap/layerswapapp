export type CatalogueToken = {
    symbol: string
    asset?: string
    display_asset?: string | null
    logo?: string | null
    contract?: string | null
    /** The same for tokens that are one asset under several names, such as USDT and USDT0. */
    group?: string | null
}

/** Places by use, with 1 as the most used. */
export type CatalogueRanks = { source_rank?: number | null; destination_rank?: number | null }

export type CatalogueNetwork = {
    name: string
    display_name: string
    logo?: string | null
    type?: string
    tokens: CatalogueToken[]
}

export type CatalogueRoute = CatalogueRanks & {
    name: string
    tokens: (CatalogueToken & CatalogueRanks & { status: 'active' | 'inactive' | 'not_found' })[]
}

export type NetworkPage = {
    id: string
    slug: string
    name: string
    logo: string | null
    tokens: { symbol: string; label: string; logo: string | null; contract: string | null; canSend: boolean; canReceive: boolean }[]
    canSend: boolean
    canReceive: boolean
}

export const migrationPaths = ['/transfer/sei', '/transfer/dai', '/transfer/starknet_usdc']
const reservedSlugs = new Set(migrationPaths.map(path => path.split('/').pop()))
const slugAliases: Record<string, string> = { SEI_MAINNET: 'sei-bridge' }

export function networkSlug(id: string): string {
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
    networks: CatalogueNetwork[], sources: CatalogueRoute[], destinations: CatalogueRoute[],
): NetworkPage[] {
    const activeTokens = (routes: CatalogueRoute[]) => {
        const result = new Map<string, Set<string>>()
        for (const route of routes) {
            if (result.has(route.name)) throw new Error(`Duplicate route network: ${route.name}`)
            result.set(route.name, new Set(route.tokens.filter(token => token.status === 'active').map(token => token.symbol)))
        }
        return result
    }
    const sourceTokens = activeTokens(sources)
    const destinationTokens = activeTokens(destinations)
    const slugs = new Set<string>()
    const pages: NetworkPage[] = []

    for (const network of networks) {
        // Mainnet IDs are stable; display names and route availability can change.
        if (!/^[A-Z0-9]+(?:[_-][A-Z0-9]+)*_MAINNET$/.test(network.name) || !network.tokens.length) continue
        const slug = networkSlug(network.name)
        if (reservedSlugs.has(slug) || slugs.has(slug)) throw new Error(`Conflicting network slug: ${slug}`)
        slugs.add(slug)
        const symbols = new Set<string>()
        const tokens = network.tokens.map(token => {
            if (symbols.has(token.symbol)) throw new Error(`Duplicate token on ${network.name}: ${token.symbol}`)
            symbols.add(token.symbol)
            return {
                symbol: token.symbol,
                label: token.display_asset?.trim() || token.asset?.trim() || token.symbol,
                logo: networkLogo(token.logo),
                contract: typeof token.contract === 'string' ? token.contract.trim() || null : null,
                canSend: sourceTokens.get(network.name)?.has(token.symbol) || false,
                canReceive: destinationTokens.get(network.name)?.has(token.symbol) || false,
            }
        })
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

export function sitemapPaths(networks: Pick<NetworkPage, 'slug'>[]): string[] {
    return ['/', '/help', '/networks', ...networks.map(network => `/transfer/${network.slug}`), ...migrationPaths]
}
