import { LAYERSWAP_API_KEYS, LAYERSWAP_API_URL } from "@layerswap/utils";
import { LayerSwapSettings } from "../../Models/LayerSwapSettings";
import LayerSwapApiClient from "../../lib/apiClients/layerSwapApiClient";
import { fetchExtendedRouteFlags } from "../../lib/extendedRoutes/remoteFlags";
import { inflateSettings } from "../settingsCompression";
import { getSettings } from "./getSettings";

export const SETTINGS_CATALOG_URL = 'https://layerswap.io/app/api/widget-settings'
const CATALOG_RESPONSE_TIMEOUT_MS = 5_000

function resolveCatalogVersion(apiKey: string) {
    if (LayerSwapApiClient.apiBaseEndpoint !== LAYERSWAP_API_URL) return undefined
    return Object.entries(LAYERSWAP_API_KEYS).find(([, key]) => key === apiKey)?.[0]
}

async function fetchSettingsCatalog(version: string, signal?: AbortSignal): Promise<LayerSwapSettings | null> {
    const controller = new AbortController()
    const abort = () => controller.abort()
    const responseTimeout = setTimeout(abort, CATALOG_RESPONSE_TIMEOUT_MS)
    signal?.addEventListener('abort', abort)
    try {
        const res = await fetch(`${SETTINGS_CATALOG_URL}?version=${version}`, { signal: controller.signal })
        clearTimeout(responseTimeout)
        return res.ok ? inflateSettings(await res.json()) : null
    } catch {
        return null
    } finally {
        clearTimeout(responseTimeout)
        signal?.removeEventListener('abort', abort)
    }
}

/**
 * Browser-side settings load. The built-in API keys read the CDN-cached catalog;
 * partner keys, custom API hosts and catalog failures use the API directly.
 * An aborted load never starts the fallback, which would reset the shared API key.
 */
export async function getClientSettings(apiKey: string, signal?: AbortSignal): Promise<LayerSwapSettings | null> {
    const version = resolveCatalogVersion(apiKey)
    if (!version) return getSettings(apiKey, { signal })

    LayerSwapApiClient.apiKey = apiKey
    const [settings, featureFlags] = await Promise.all([
        fetchSettingsCatalog(version, signal).then(catalog => {
            if (catalog || signal?.aborted) return catalog
            return getSettings(apiKey, { includeFeatureFlags: false, signal })
        }),
        fetchExtendedRouteFlags(),
    ])
    return settings && { ...settings, featureFlags }
}
