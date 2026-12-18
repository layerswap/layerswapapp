import LayerSwapApiClient from '../layerswapApiClient'
import type { ApiResponse } from '@/models/ApiResponse'
import type { NetworkRoute } from '@/models/Network'
import { buildNetworkCatalogue, type NetworkPage } from './catalogue'
import { buildRouteGroup, routeRequests, type NetworkRoutes } from './routes'

export const refreshSeconds = 60

const api = new LayerSwapApiClient()
api._unauthInterceptor.defaults.timeout = 10_000
const saved = new Map<string, { time: number; data: Promise<unknown[]> }>()
const lastRoutes = new Map<string, NetworkRoutes>()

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
    try {
        const groups = await Promise.all(routeRequests(network).map(async ({ direction, all, direct, own }) => {
            const [allRoutes, directRoutes, ownRoutes] = await Promise.all([
                data<NetworkRoute>(request(all)), data<NetworkRoute>(request(direct)), shared<NetworkRoute>(own, request(own)),
            ])
            return buildRouteGroup(network, networks, direction, { all: allRoutes, direct: directRoutes, own: ownRoutes })
        }))
        lastRoutes.set(network.id, { groups })
        return { groups }
    } catch (error) {
        console.error(error)
        return lastRoutes.get(network.id) ?? { groups: [] }
    }
}
