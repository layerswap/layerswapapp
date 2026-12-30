import type { NetworkRoute, Token } from '@/models/Network'
import type { NetworkPage, PageToken } from './catalogue'

type Ranked = Pick<Token, 'source_rank' | 'destination_rank'>
type RouteEndpoint = Pick<NetworkPage, 'id' | 'slug' | 'name' | 'logo'> & Pick<PageToken, 'symbol' | 'label'> & { tokenLogo: string | null }
export type BridgeRoute = {
    from: RouteEndpoint; to: RouteEndpoint
    tokens: Pick<PageToken, 'symbol' | 'logo'>[]
    tokenCount: number
}
type RouteGroup = {
    direction: 'to' | 'from'
    routes: BridgeRoute[]
    next: Pick<RouteEndpoint, 'name' | 'logo'>[]
    total: number
}
export type NetworkRoutes = { groups: RouteGroup[] }
export type RouteFacts = {
    symbol: string
    peer: string
    fee: number
    largeFee: number | null
    seconds: number
    minimum: number | null
}

export function routeRequests(network: NetworkPage) {
    return (['to', 'from'] as const).filter(direction => direction === 'to' ? network.canReceive : network.canSend).map(direction => {
        const [path, ownPath, filter] = direction === 'to'
            ? ['sources', 'destinations', 'destination_network'] : ['destinations', 'sources', 'source_network']
        const options = (swaps: boolean) => `include_swaps=${swaps}&include_unmatched=false&include_unavailable=false`
        return {
            direction,
            all: `/${path}?${filter}=${network.id}&${options(true)}`,
            direct: `/${path}?${filter}=${network.id}&${options(false)}`,
            own: `/${ownPath}?${options(false)}`,
        }
    })
}

function activeSymbols(match: NetworkRoute) {
    return new Set(match.tokens.filter(token => token.status === 'active').map(token => token.symbol))
}

export function buildRouteGroup(
    network: NetworkPage, networks: NetworkPage[], direction: RouteGroup['direction'],
    { all, direct, own }: Record<'all' | 'direct' | 'own', NetworkRoute[]>, topNetworks: string[], from?: NetworkPage,
): RouteGroup {
    const incoming = direction === 'to'
    const rank = (item: Ranked) => (incoming ? item.source_rank : item.destination_rank) || Infinity
    const byRank = (a: Ranked, b: Ranked) => rank(a) === rank(b) ? 0 : rank(a) - rank(b)
    const topRank = ({ name }: NetworkRoute) => topNetworks.includes(name) ? topNetworks.indexOf(name) : topNetworks.length
    const catalogue = new Map(networks.map(network => [network.id, network]))
    const localTokens = own.find(match => match.name === network.id)?.tokens.filter(token => token.status === 'active') ?? []
    const endpoint = (network: NetworkPage, token: PageToken): RouteEndpoint => ({
        id: network.id, slug: network.slug, name: network.name, logo: network.logo, symbol: token.symbol, label: token.label, tokenLogo: token.logo,
    })
    const directTokens = new Map(direct.map(match => [match.name, activeSymbols(match)]))
    const seen = new Set<string>()
    const routes: BridgeRoute[] = []
    const others: NetworkPage[] = []
    for (const match of [...all].sort((a, b) => topRank(a) - topRank(b) || byRank(a, b) || a.name.localeCompare(b.name, 'en'))) {
        if (seen.has(match.name)) continue
        seen.add(match.name)
        const peer = catalogue.get(match.name)
        if (!peer || peer.id === network.id || (from && peer.id !== from.id)) continue
        const peerTokens = new Map(peer.tokens.filter(token => incoming ? token.canSend : token.canReceive).map(token => [token.symbol, token]))
        const active = activeSymbols(match)
        const tokens = match.tokens.filter(token => active.has(token.symbol) && peerTokens.has(token.symbol))
            .sort((a, b) => byRank(a, b) || a.symbol.localeCompare(b.symbol, 'en'))
        if (!tokens.length) continue
        const localToken = (token: Token) => {
            const { symbol } = localTokens.find(local => local.symbol === token.symbol)
                || localTokens.find(local => token.group && local.group === token.group) || {}
            return network.tokens.find(local => local.symbol === symbol)
        }
        const directToken = tokens.find(token => directTokens.get(match.name)?.has(token.symbol) && localToken(token))
        const token = directToken || (from && tokens[0])
        if (!token || routes.length === 6) {
            others.push(peer)
            continue
        }
        const local = endpoint(network, localToken(token) || network.tokens.find(token => incoming ? token.canReceive : token.canSend))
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

export function listWithMore(names: string[], more: number, noun: string, type: 'conjunction' | 'disjunction' = 'disjunction') {
    const rest = more > 0 ? [`${more.toLocaleString('en-US')} other ${noun}${more === 1 ? '' : 's'}`] : []
    return new Intl.ListFormat('en-GB', { type }).format([...names, ...rest])
}

export function routeKey(route: BridgeRoute) {
    return JSON.stringify([route.from.id, route.from.symbol, route.to.id, route.to.symbol])
}
