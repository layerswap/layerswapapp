import type { CatalogueRanks, CatalogueRoute, CatalogueToken, NetworkPage } from './catalogue'

type Token = NetworkPage['tokens'][number]
type RouteEndpoint = Pick<NetworkPage, 'id' | 'slug' | 'name' | 'logo'> & Pick<Token, 'symbol' | 'label'> & { tokenLogo: string | null }
export type BridgeRoute = {
    from: RouteEndpoint; to: RouteEndpoint
    /** The other network's most used tokens that can be bridged on this route, and how many there are in all. */
    tokens: Pick<Token, 'symbol' | 'logo'>[]
    tokenCount: number
}
export type RouteGroup = {
    direction: 'to' | 'from'
    /** The examples shown, the next three networks after them, and the number of networks with an active route. */
    routes: BridgeRoute[]
    next: Pick<RouteEndpoint, 'name' | 'logo'>[]
    total: number
}
export type NetworkRoutes = { checkedAt: string; groups: RouteGroup[] }

// The requests for each direction, without a token, so that they answer for all of them: every token that each network
// can bridge, and only those that arrive as the same asset instead of being swapped for another one ("direct"). The last
// is the same for every page. It has the tokens of this page's own network that any direct route takes: a network can
// have two of one asset and only bridge one of them, such as USDC.e and not USDC on zkSync Era.
export function routeRequests(network: NetworkPage) {
    return (['to', 'from'] as const).filter(direction => direction === 'to' ? network.canReceive : network.canSend).map(direction => {
        const [path, ownPath, filter] = direction === 'to'
            ? ['sources', 'destinations', 'destination_network'] : ['destinations', 'sources', 'source_network']
        const options = (swaps: boolean) => `include_swaps=${swaps}&include_unmatched=false&include_unavailable=false`
        return {
            direction,
            all: `${path}?${filter}=${network.id}&${options(true)}`,
            direct: `${path}?${filter}=${network.id}&${options(false)}`,
            own: `${ownPath}?${options(false)}`,
        }
    })
}

function activeSymbols(match: CatalogueRoute) {
    return new Set(match.tokens.filter(token => token.status === 'active').map(token => token.symbol))
}

// The networks and their tokens go by the API's usage ranks, as in the widget's own picker. An example bridges the
// network's most used token that arrives as the same asset, which this page's network can have under another name (USDT
// and USDT0). A network without one is only counted, because the API does not say which tokens its swaps go between.
export function buildRouteGroup(
    network: NetworkPage, networks: NetworkPage[], direction: RouteGroup['direction'],
    { all, direct, own }: Record<'all' | 'direct' | 'own', CatalogueRoute[]>,
): RouteGroup {
    const incoming = direction === 'to'
    const rank = (item: CatalogueRanks) => (incoming ? item.source_rank : item.destination_rank) || Infinity
    const byRank = (a: CatalogueRanks, b: CatalogueRanks) => rank(a) === rank(b) ? 0 : rank(a) - rank(b)
    const catalogue = new Map(networks.map(network => [network.id, network]))
    const localTokens = own.find(match => match.name === network.id)?.tokens.filter(token => token.status === 'active') ?? []
    const endpoint = (network: NetworkPage, token: Token): RouteEndpoint => ({
        id: network.id, slug: network.slug, name: network.name, logo: network.logo, symbol: token.symbol, label: token.label, tokenLogo: token.logo,
    })
    const directTokens = new Map(direct.map(match => [match.name, activeSymbols(match)]))
    const seen = new Set<string>()
    const routes: BridgeRoute[] = []
    const others: NetworkPage[] = []
    for (const match of [...all].sort((a, b) => byRank(a, b) || a.name.localeCompare(b.name, 'en'))) {
        if (seen.has(match.name)) throw new Error(`Duplicate route network: ${match.name}`)
        seen.add(match.name)
        const symbols = new Set<string>()
        for (const token of match.tokens) {
            if (symbols.has(token.symbol)) throw new Error(`Duplicate route token on ${match.name}: ${token.symbol}`)
            symbols.add(token.symbol)
        }
        const peer = catalogue.get(match.name)
        if (!peer || peer.id === network.id) continue
        const peerTokens = new Map(peer.tokens.filter(token => incoming ? token.canSend : token.canReceive).map(token => [token.symbol, token]))
        const active = activeSymbols(match)
        const tokens = match.tokens.filter(token => active.has(token.symbol) && peerTokens.has(token.symbol))
            .sort((a, b) => byRank(a, b) || a.symbol.localeCompare(b.symbol, 'en'))
        if (!tokens.length) continue
        const same = (token: CatalogueToken) => {
            const { symbol } = localTokens.find(local => local.symbol === token.symbol)
                || localTokens.find(local => token.group && local.group === token.group) || {}
            return network.tokens.find(local => local.symbol === symbol)
        }
        const token = tokens.find(token => directTokens.get(match.name)?.has(token.symbol) && same(token))
        if (!token || routes.length === 6) {
            others.push(peer)
            continue
        }
        const local = endpoint(network, same(token))
        const remote = endpoint(peer, peerTokens.get(token.symbol))
        routes.push({
            ...(incoming ? { from: remote, to: local } : { from: local, to: remote }),
            tokens: [token, ...tokens.filter(other => other !== token)].slice(0, 3).map(({ symbol }) => ({ symbol, logo: peerTokens.get(symbol).logo })),
            tokenCount: tokens.length,
        })
    }
    return {
        direction, routes,
        next: others.slice(0, 3).map(({ name, logo }) => ({ name, logo })),
        total: routes.length + others.length,
    }
}

export function routeInitialValues(route: BridgeRoute) {
    return { from: route.from.id, fromAsset: route.from.symbol, to: route.to.id, toAsset: route.to.symbol }
}

export function routeKey(route: BridgeRoute) {
    return JSON.stringify([route.from.id, route.from.symbol, route.to.id, route.to.symbol])
}
