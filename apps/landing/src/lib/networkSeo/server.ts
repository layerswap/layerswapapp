import LayerSwapApiClient from '../layerswapApiClient'
import type { ApiResponse } from '@/models/ApiResponse'
import type { NetworkRoute } from '@/models/Network'
import { buildNetworkCatalogue, type NetworkPage } from './catalogue'
import { buildRouteGroup, routeRequests, type NetworkRoutes, type RouteFacts } from './routes'

export const refreshSeconds = 60

const api = new LayerSwapApiClient()
api._unauthInterceptor.defaults.timeout = 10_000
const saved = new Map<string, { time: number; data: Promise<unknown[]> }>()

async function data<T>(load: () => Promise<ApiResponse<T[]>>): Promise<T[]> {
    const response = await load()
    if (response?.error || !Array.isArray(response?.data)) throw new Error('Layerswap API request failed')
    return response.data
}

function shared<T>(key: string, load: () => Promise<ApiResponse<T[]>>): Promise<T[]> {
    const last = saved.get(key) as { time: number; data: Promise<T[]> } | undefined
    if (last && Date.now() - last.time < refreshSeconds * 1000) return last.data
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

export async function fetchNetworkRoutes(network: NetworkPage, networks: NetworkPage[]): Promise<NetworkRoutes> {
    const groups = await Promise.all(routeRequests(network).map(async ({ direction, all, direct, own }) => {
        const [allRoutes, directRoutes, ownRoutes] = await Promise.all([
            data<NetworkRoute>(request(all)), data<NetworkRoute>(request(direct)), shared<NetworkRoute>(own, request(own)),
        ])
        return buildRouteGroup(network, networks, direction, { all: allRoutes, direct: directRoutes, own: ownRoutes })
    }))
    return { groups }
}

export async function fetchRouteFacts({ groups }: NetworkRoutes): Promise<RouteFacts | null> {
    const route = groups.find(group => group.direction === 'to')?.routes[0]
    if (!route) return null
    const { from, to } = route
    try {
        const networks = await shared('networks', () => api.GetLSNetworksAsync())
        const token = networks.find(network => network.name === from.id).tokens.find(token => token.symbol === from.symbol)
        const query = new URLSearchParams({ source_network: from.id, source_token: from.symbol, destination_network: to.id, destination_token: to.symbol, refuel: 'false' })
        const quote = (usd: number) => api.fetcher(`/quote?${query}&amount=${(usd / token.price_in_usd).toFixed(token.precision)}`).then(response => response.data.quote)
        const [small, large, limits] = await Promise.all([
            quote(100), quote(1000).catch(() => null), api.fetcher(`/limits?${query}`).catch(() => null),
        ])
        const [hours, minutes, seconds] = small.avg_completion_time.split(':').map(Number)
        return {
            symbol: from.symbol,
            peer: from.name,
            fee: small.total_fee_in_usd,
            largeFee: large?.total_fee_in_usd ?? null,
            seconds: hours * 3600 + minutes * 60 + seconds,
            minimum: limits ? limits.data.min_amount * token.price_in_usd : null,
        }
    } catch {
        return null
    }
}
