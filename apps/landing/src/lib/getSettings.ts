import LayerSwapApiClient from "./layerswapApiClient";
import { getThemeData } from "./settingsHelper";
import { NetworkWithTokens } from "@/models/Network";

const getUsableRoutes = (data: unknown): NetworkWithTokens[] | null => {
    if (!Array.isArray(data) || !data.every(route =>
        route && typeof route.name === 'string' && typeof route.display_name === 'string' &&
        typeof route.logo === 'string' && Array.isArray(route.tokens) &&
        route.tokens.every(token => token && typeof token.symbol === 'string' && typeof token.logo === 'string')
    )) return null

    const routes = data.filter(route => route.tokens.length > 0)
    return routes.length > 0 ? routes : null
}

export async function getServerSideProps(context) {

    const app = context.query?.appName || context.query?.addressSource
    const apiKey = JSON.parse(process.env.API_KEYS || "{}")?.[app] || process.env.NEXT_PUBLIC_API_KEY || null
    LayerSwapApiClient.apiKey = apiKey
    const apiClient = new LayerSwapApiClient()
    apiClient._unauthInterceptor.defaults.timeout = 10_000

    const fetchSettings = async () => {
        if (process.env.NEXT_PUBLIC_MAINTANANCE === 'true') return null

        try {
            const [
                networksResponse,
                { data: sourceExchangesData },
                sourcesResponse,
                destinationsResponse
            ] = await Promise.all([
                apiClient.GetLSNetworksAsync(),
                apiClient.GetSourceExchangesAsync().catch(() => ({ data: [] })),
                apiClient.GetRoutesAsync('sources'),
                apiClient.GetRoutesAsync('destinations')
            ])

            if (networksResponse?.error || sourcesResponse?.error || destinationsResponse?.error) return null

            const networkData = networksResponse?.data
            const sourceRoutes = getUsableRoutes(sourcesResponse?.data)
            const destinationRoutes = getUsableRoutes(destinationsResponse?.data)

            // Empty or incomplete API responses must reach the maintenance page before rendering the widget.
            if (!Array.isArray(networkData) || networkData.length === 0 ||
                !networkData.every(network => network && typeof network.name === 'string') ||
                !sourceRoutes || !destinationRoutes) return null

            return {
                networks: networkData,
                sourceExchanges: Array.isArray(sourceExchangesData) ? sourceExchangesData : [],
                sourceRoutes,
                destinationRoutes
            }
        }
        catch {
            return null
        }
    }

    const [themeData, settings] = await Promise.all([
        getThemeData(context.query),
        fetchSettings()
    ])

    if (!settings) {
        context.res.statusCode = 503
        context.res.setHeader('Cache-Control', 'no-store')
        context.res.setHeader('Retry-After', '60')
    } else {
        context.res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300')
    }

    return {
        props: { settings, themeData, apiKey }
    }
}
