import type { NetworkRoute, NetworkWithTokens } from '@/models/Network'

export type PageToken = { symbol: string; label: string; logo: string | null; contract: string | null; canSend: boolean; canReceive: boolean }
export type NetworkPage = {
    id: string
    slug: string
    name: string
    logo: string | null
    rank: number
    updated: string
    tokens: PageToken[]
    canSend: boolean
    canReceive: boolean
}

export type TokenGroup = { count: number; tokens: PageToken[] }
export type NetworkSummary = Omit<NetworkPage, 'tokens' | 'rank' | 'updated'> & { tokens: Record<'all' | 'to' | 'from', TokenGroup> }

export const firstShown = 8
export const moreShown = 32
const listedTokens = firstShown + moreShown + 2
const exampleTokens = 5

const tokenOrder = new Map([['ETH', 0], ['USDC', 1], ['USDT', 2]])

function networkSlug(id: string): string {
    return id.replace(/_MAINNET$/, '').toLowerCase().replace(/_/g, '-')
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

export function latestDate(dates: (string | undefined)[]): string {
    return dates.reduce((latest, date) => date > latest ? date : latest, '')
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
        if (slugs.has(slug)) continue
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
            id: network.name, slug, name: network.display_name.trim(), logo: networkLogo(network.logo), rank: network.destination_rank || 999, tokens,
            updated: latestDate(network.tokens
                .filter(({ symbol }) => sourceTokens.get(network.name)?.has(symbol) || destinationTokens.get(network.name)?.has(symbol))
                .map(token => token.listing_date?.slice(0, 10))),
            canSend: tokens.some(token => token.canSend),
            canReceive: tokens.some(token => token.canReceive),
        })
    }
    if (!pages.length) throw new Error('Network catalogue has no eligible mainnet pages')
    return pages.sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export function bridgeableTokens(network: NetworkPage): PageToken[] {
    return network.tokens.filter(token => token.canSend || token.canReceive)
}

export function networkSummary(network: NetworkPage): NetworkSummary {
    const { rank, updated, ...summary } = network
    const group = (tokens: PageToken[], size: number): TokenGroup => ({ count: tokens.length, tokens: tokens.slice(0, size) })
    return {
        ...summary,
        tokens: {
            all: group(bridgeableTokens(network), listedTokens),
            to: group(network.tokens.filter(token => token.canReceive), exampleTokens),
            from: group(network.tokens.filter(token => token.canSend), exampleTokens),
        },
    }
}

export type NetworkLink = Pick<NetworkPage, 'slug' | 'name' | 'logo' | 'canSend' | 'canReceive'> & {
    tokenPreview: string[]
    tokenCount: number
}

export function networkLink(network: NetworkPage): NetworkLink {
    const { slug, name, logo, canSend, canReceive } = network
    const tokens = bridgeableTokens(network).map(token => token.symbol)
    return { slug, name, logo, canSend, canReceive, tokenPreview: tokens.slice(0, 3), tokenCount: tokens.length }
}

export function transferInitialValues(network: Pick<NetworkPage, 'id' | 'canReceive'>): { to: string } | { from: string } {
    return network.canReceive ? { to: network.id } : { from: network.id }
}

