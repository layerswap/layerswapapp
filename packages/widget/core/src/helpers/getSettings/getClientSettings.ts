import { LAYERSWAP_API_KEYS, LAYERSWAP_API_URL } from "@layerswap/utils";
import { LayerSwapSettings } from "../../Models/LayerSwapSettings";
import LayerSwapApiClient from "../../lib/apiClients/layerSwapApiClient";
import { fetchExtendedRouteFlags } from "../../lib/extendedRoutes/remoteFlags";
import { inflateSettings } from "../settingsCompression";
import { getSettings } from "./getSettings";

export const SETTINGS_CATALOG_URL = 'https://layerswap.io/app/api/widget-settings'
const DIRECT_LOAD_DELAY_MS = 2_000
// Longer than the endpoint's own API timeout: a cancelled request never fills the CDN cache.
const CATALOG_RESPONSE_TIMEOUT_MS = 30_000

function resolveCatalogVersion(apiKey: string) {
    if (LayerSwapApiClient.apiBaseEndpoint !== LAYERSWAP_API_URL) return undefined
    return Object.entries(LAYERSWAP_API_KEYS).find(([, key]) => key === apiKey)?.[0]
}

/**
 * Loads the CDN-cached catalog. The API joins when the catalog fails, or has not
 * started responding after a short delay; the first success wins.
 */
function loadBuiltInSettings(apiKey: string, version: string, signal?: AbortSignal) {
    return new Promise<LayerSwapSettings | null>(resolve => {
        const catalogRequest = new AbortController()
        const directRequest = new AbortController()
        let direct: Promise<LayerSwapSettings | null> | undefined
        let settled = false

        const settle = (settings: LayerSwapSettings | null) => {
            settled = true
            clearTimeout(directDelay)
            resolve(settings)
        }
        const loadDirect = () => direct ??= getSettings(apiKey, { includeFeatureFlags: false, signal: directRequest.signal })
        const loadCatalog = async () => {
            const res = await fetch(`${SETTINGS_CATALOG_URL}?version=${version}&format=2`, { signal: catalogRequest.signal })
            clearTimeout(responseTimeout)
            if (!res.ok) return null
            clearTimeout(directDelay)
            const body = await res.text()
            // The API already won, so this download only had to fill the CDN cache.
            if (settled) return null
            const catalog = JSON.parse(body)
            return catalog?.__compressedSettingsV2 ? inflateSettings(catalog) : null
        }

        const directDelay = setTimeout(() => loadDirect().then(settings => { if (settings) settle(settings) }), DIRECT_LOAD_DELAY_MS)
        const responseTimeout = setTimeout(() => catalogRequest.abort(), CATALOG_RESPONSE_TIMEOUT_MS)
        signal?.addEventListener('abort', () => {
            settle(null)
            catalogRequest.abort()
            directRequest.abort()
        }, { once: true })

        loadCatalog().catch(() => null).then(catalog => {
            clearTimeout(responseTimeout)
            if (settled) return
            if (!catalog) return loadDirect().then(settle)
            settle(catalog)
            directRequest.abort()
        })
    })
}

/**
 * Browser-side settings load. The built-in API keys read the CDN-cached catalog;
 * partner keys and custom API hosts use the API directly.
 * An aborted load never starts an API request, which would reset the shared API key.
 */
export async function getClientSettings(apiKey: string, signal?: AbortSignal): Promise<LayerSwapSettings | null> {
    const version = resolveCatalogVersion(apiKey)
    if (!version) return getSettings(apiKey, { signal })

    LayerSwapApiClient.apiKey = apiKey
    const [settings, featureFlags] = await Promise.all([
        loadBuiltInSettings(apiKey, version, signal),
        fetchExtendedRouteFlags(),
    ])
    return settings && { ...settings, featureFlags }
}
