import { transferConfig } from '../transferConfig'
import { buildNetworkCatalogue, type CatalogueNetwork, type CatalogueRoute, type NetworkPage } from './catalogue'
import { buildRouteGroup, routeRequests, type NetworkRoutes } from './routes'
import { readBuildRouteCache, writeBuildRouteCache } from './buildRouteCache'

type BuildState = {
    configuration: string
    catalogue?: Promise<NetworkPage[]>
    queue: Promise<void>
    nextRequestAt: number
}

// Next bundles pages separately, so a module-local cache is not shared by the
// directory and bridge pages. Only build workers use this process-wide state.
const buildGlobal = globalThis as typeof globalThis & { __layerswapNetworkSeoBuild?: BuildState }
function buildState(): BuildState | undefined {
    if (process.env.NEXT_PHASE !== 'phase-production-build') return undefined
    const configuration = `${transferConfig.apiUri}\0${transferConfig.apiKey}`
    if (buildGlobal.__layerswapNetworkSeoBuild?.configuration !== configuration) {
        buildGlobal.__layerswapNetworkSeoBuild = { configuration, queue: Promise.resolve(), nextRequestAt: 0 }
    }
    return buildGlobal.__layerswapNetworkSeoBuild
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

// Server-only: import from getStaticProps/getStaticPaths/getServerSideProps.
export function networkRevalidateSeconds(): number {
    const seconds = Number(process.env.NETWORK_SEO_REVALIDATE_SECONDS || 3600)
    if (!Number.isSafeInteger(seconds) || seconds < 1) throw new Error('Invalid NETWORK_SEO_REVALIDATE_SECONDS')
    return seconds
}

function nonemptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0
}

export function parseCatalogueResponse(payload: unknown, routes: false): CatalogueNetwork[]
export function parseCatalogueResponse(payload: unknown, routes: true): CatalogueRoute[]
export function parseCatalogueResponse(payload: unknown, routes: boolean): CatalogueNetwork[] | CatalogueRoute[] {
    const response = payload as { data?: unknown; error?: unknown } | null
    if (!response || response.error || !Array.isArray(response.data)) throw new Error('Invalid catalogue API response')
    if (!routes && !response.data.length) throw new Error('Empty network catalogue')
    for (const network of response.data) {
        if (!network || !nonemptyString(network.name) || (!routes && !nonemptyString(network.display_name)) || !Array.isArray(network.tokens)) {
            throw new Error('Invalid network catalogue entry')
        }
        for (const token of network.tokens) {
            if (!token || !nonemptyString(token.symbol)
                || (token.asset != null && typeof token.asset !== 'string')
                || (token.display_asset != null && typeof token.display_asset !== 'string')
                || (routes && !['active', 'inactive', 'not_found'].includes(token.status))) {
                throw new Error('Invalid network catalogue token')
            }
        }
    }
    return response.data
}

async function requestWithRetry(endpoint: string, state?: BuildState): Promise<unknown> {
    const deadline = Date.now() + 20_000
    for (let attempt = 0; attempt < 3; attempt++) {
        if (state) {
            // One request per second during pre-rendering, including retries.
            await sleep(Math.max(0, state.nextRequestAt - Date.now()))
            state.nextRequestAt = Date.now() + 1000
        }
        const remaining = deadline - Date.now()
        if (remaining <= 0) throw new Error(`Catalogue ${endpoint.split('?')[0]} request timed out`)
        const response = await fetch(`${transferConfig.apiUri.replace(/\/$/, '')}/api/v2/${endpoint}`, {
            headers: { 'X-LS-APIKEY': transferConfig.apiKey },
            signal: AbortSignal.timeout(Math.min(15_000, remaining)),
            cache: 'no-store',
        })
        if (response.ok) return response.json() as Promise<unknown>

        const error = new Error(`Catalogue ${endpoint.split('?')[0]} returned ${response.status}`)
        await response.body?.cancel()
        if (response.status !== 429 || attempt === 2) throw error

        const retryAfter = response.headers.get('Retry-After')
        const seconds = retryAfter === null ? NaN : Number(retryAfter)
        const requestedDelay = Number.isFinite(seconds)
            ? seconds * 1000 : Date.parse(retryAfter || '') - Date.now()
        const delay = Math.max(1000 * 2 ** attempt, Number.isFinite(requestedDelay) ? requestedDelay : 0)
        // Fail rather than retry earlier than the API permits or hold an ISR
        // request indefinitely. The previous successful page stays cached.
        if (delay > 10_000 || Date.now() + delay >= deadline) throw error
        console.warn(`[network-seo] Catalogue ${endpoint.split('?')[0]} rate limited; retrying in ${delay}ms (${attempt + 1}/2)`)
        await sleep(delay)
    }
    throw new Error('Catalogue request exhausted retries')
}

// `next dev` runs getStaticPaths/getStaticProps on every navigation, so each page change
// (including Back) waited several seconds on the live API. In development only, reuse
// responses for a few minutes. globalThis keeps them across hot reloads.
const devGlobal = globalThis as typeof globalThis & { __layerswapNetworkSeoDev?: Map<string, { at: number; response: Promise<unknown> }> }
function devCachedRequest(endpoint: string): Promise<unknown> {
    const cache = devGlobal.__layerswapNetworkSeoDev ??= new Map()
    const hit = cache.get(endpoint)
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.response
    const response = requestWithRetry(endpoint)
    cache.set(endpoint, { at: Date.now(), response })
    response.catch(() => cache.delete(endpoint))
    return response
}

function request(endpoint: string): Promise<unknown> {
    const state = buildState()
    if (!state && process.env.NODE_ENV === 'development') return devCachedRequest(endpoint)
    if (!state) return requestWithRetry(endpoint)
    // Queue the entire retry cycle so all build requests respect a 429 cooldown.
    const result = state.queue.then(() => requestWithRetry(endpoint, state))
    state.queue = result.then(() => undefined, () => undefined)
    return result
}

async function loadNetworkCatalogue(): Promise<NetworkPage[]> {
    try {
        const query = '?include_unmatched=true&include_swaps=true&include_unavailable=true'
        const [networks, sources, destinations] = await Promise.all([
            request('networks'), request(`sources${query}`), request(`destinations${query}`),
        ])
        return buildNetworkCatalogue(
            parseCatalogueResponse(networks, false),
            parseCatalogueResponse(sources, true),
            parseCatalogueResponse(destinations, true),
        )
    } catch (error) {
        // Never turn an outage into a successful empty catalogue or a 404.
        console.error('[network-seo] Catalogue refresh failed:', error instanceof Error ? error.message : 'Unknown error')
        throw error
    }
}

export function fetchNetworkCatalogue(): Promise<NetworkPage[]> {
    const state = buildState()
    // Never reuse the build snapshot for ISR, blocking fallbacks or the sitemap.
    if (!state) return loadNetworkCatalogue()
    if (!state.catalogue) {
        state.catalogue = loadNetworkCatalogue().catch(error => {
            state.catalogue = undefined
            throw error
        })
    }
    return state.catalogue
}

async function fetchRouteMatches(endpoint: string): Promise<{ checkedAt: string; matches: CatalogueRoute[] }> {
    const state = buildState()
    // Only builds can reuse these snapshots. ISR and blocking fallbacks
    // always verify routes live and preserve the old page on failures.
    const cached = state && await readBuildRouteCache(state.configuration, endpoint)
    if (cached) {
        try {
            return { checkedAt: cached.checkedAt, matches: parseCatalogueResponse({ data: cached.matches }, true) }
        } catch { /* Invalid cached data must be verified again. */ }
    }
    const matches = parseCatalogueResponse(await request(endpoint), true)
    const snapshot = { checkedAt: new Date().toISOString(), matches }
    if (state) await writeBuildRouteCache(state.configuration, endpoint, snapshot)
    return snapshot
}

export async function fetchNetworkRoutes(network: NetworkPage, networks: NetworkPage[]): Promise<NetworkRoutes> {
    try {
        const snapshots = await Promise.all(routeRequests(network).map(async ({ direction, ...endpoints }) => {
            const [all, direct, own] = await Promise.all([endpoints.all, endpoints.direct, endpoints.own].map(fetchRouteMatches))
            return {
                checkedAt: [all, direct, own].map(answer => answer.checkedAt).sort()[0],
                group: buildRouteGroup(network, networks, direction, { all: all.matches, direct: direct.matches, own: own.matches }),
            }
        }))
        // Keep the original verification time when a build reuses a snapshot.
        return {
            checkedAt: snapshots.map(snapshot => snapshot.checkedAt).sort()[0] || new Date().toISOString(),
            groups: snapshots.map(snapshot => snapshot.group),
        }
    } catch (error) {
        // Keep the previous ISR page, including its route snapshot, on failures.
        console.error(`[network-seo] Route refresh failed for ${network.id}:`, error instanceof Error ? error.message : 'Unknown error')
        throw error
    }
}
