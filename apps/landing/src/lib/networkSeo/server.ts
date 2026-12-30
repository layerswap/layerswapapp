import LayerSwapApiClient from '../layerswapApiClient'
import type { ApiResponse } from '@/models/ApiResponse'
import type { NetworkRoute } from '@/models/Network'
import { buildNetworkCatalogue, type NetworkPage } from './catalogue'
import { buildRouteGroup, routeRequests, type NetworkRoutes, type RouteFacts } from './routes'

export const refreshSeconds = 60
const topRouteCount = 50

const api = new LayerSwapApiClient()
api._unauthInterceptor.defaults.timeout = 10_000
const saved = new Map<string, { time: number; data: Promise<unknown[]> }>()

async function data<T>(load: () => Promise<ApiResponse<T[]>>): Promise<T[]> {
    const response = await load()
    if (response?.error || !Array.isArray(response?.data)) throw new Error('Layerswap API request failed')
    return response.data
}

function shared<T>(key: string, load: () => Promise<ApiResponse<T[]>>, seconds = refreshSeconds): Promise<T[]> {
    const last = saved.get(key) as { time: number; data: Promise<T[]> } | undefined
    if (last && Date.now() - last.time < seconds * 1000) return last.data
    const next = data(load).catch(error => {
        if (last) return last.data
        saved.delete(key)
        throw error
    })
    saved.set(key, { time: Date.now(), data: next })
    return next
}

const request = (endpoint: string) => () => api.fetcher(endpoint)

export async function fetchNetworkCatalogue(): Promise<NetworkPage[]> {
    const [networks, sources, destinations] = await Promise.all([
        shared('networks', () => api.GetLSNetworksAsync()),
        shared('sources', () => api.GetRoutesAsync('sources')),
        shared('destinations', () => api.GetRoutesAsync('destinations')),
    ])
    return buildNetworkCatalogue(networks, sources, destinations)
}

export async function fetchNetworkRoutes(network: NetworkPage, networks: NetworkPage[], from?: NetworkPage): Promise<NetworkRoutes> {
    const requests = routeRequests(network).filter(({ direction }) => !from || direction === 'to')
    const groups = await Promise.all(requests.map(async ({ direction, all, direct, own }) => {
        const [topRoutes, allRoutes, directRoutes, ownRoutes] = await Promise.all([
            from ? [] : fetchTopRoutes(networks),
            data<NetworkRoute>(request(all)), data<NetworkRoute>(request(direct)), shared<NetworkRoute>(own, request(own)),
        ])
        const topNetworks = topRoutes.filter(route => route[direction] === network).map(route => direction === 'to' ? route.from.id : route.to.id)
        return buildRouteGroup(network, networks, direction, { all: allRoutes, direct: directRoutes, own: ownRoutes }, topNetworks, from)
    }))
    return { groups }
}

export async function fetchTopRoutes(networks: NetworkPage[]): Promise<Record<'from' | 'to', NetworkPage>[]> {
    const volumes = await shared('analytics', async () => {
        const { data, error } = await api.GetAnalyticsAsync()
        return { data: data?.networks, error }
    }, 60 * 60).catch(() => [])
    const byId = new Map(networks.map(network => [network.id, network]))
    return volumes
        .flatMap(({ network, source_chains }) => source_chains.map(source => ({
            from: byId.get(source.network.name),
            to: byId.get(network.name),
            usd: source.amount_in_usd,
        })))
        .filter(({ from, to }) => from?.canSend && to?.canReceive && from !== to)
        .sort((a, b) => b.usd - a.usd)
        .slice(0, topRouteCount)
}

export async function fetchRouteFacts({ groups }: NetworkRoutes): Promise<RouteFacts | null> {
    const route = groups.find(group => group.direction === 'to')?.routes[0]
    if (!route) return null
    const { from, to } = route
    try {
        const networks = await shared('networks', () => api.GetLSNetworksAsync())
        const token = networks.find(network => network.name === from.id).tokens.find(token => token.symbol === from.symbol)
        const params = { source_network: from.id, source_token: from.symbol, destination_network: to.id, destination_token: to.symbol }
        const amount = (usd: number) => (usd / token.price_in_usd).toFixed(token.precision)
        const [small, large, limits] = await Promise.all([
            api.GetQuoteAsync(params, amount(100)),
            api.GetQuoteAsync(params, amount(1000)).catch(() => null),
            api.GetLimitsAsync(params).catch(() => null),
        ])
        const { total_fee_in_usd, avg_completion_time } = small.data.quote
        const [, days, hours, minutes, seconds] = avg_completion_time.match(/^(?:(\d+)\.)?(\d+):(\d+):(.+)$/).map(part => Number(part ?? 0))
        return {
            symbol: from.symbol,
            peer: from.name,
            fee: total_fee_in_usd,
            largeFee: large?.data?.quote.total_fee_in_usd ?? null,
            seconds: days * 86400 + hours * 3600 + minutes * 60 + seconds,
            minimum: limits?.data?.min_amount_in_usd ?? null,
        }
    } catch {
        return null
    }
}
