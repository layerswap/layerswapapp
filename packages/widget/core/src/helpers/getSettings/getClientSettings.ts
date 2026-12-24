import { LAYERSWAP_API_KEYS, LAYERSWAP_API_URL } from "@layerswap/utils";
import { LayerSwapSettings } from "../../Models/LayerSwapSettings";
import LayerSwapApiClient from "../../lib/apiClients/layerSwapApiClient";
import { fetchExtendedRouteFlags } from "../../lib/extendedRoutes/remoteFlags";
import { inflateSettings } from "../settingsCompression";
import { getSettings } from "./getSettings";

export const SETTINGS_CATALOG_URL = 'https://layerswap.io/app/api/widget-settings'
const CATALOG_TIMEOUT_MS = 5_000

function resolveCatalogVersion(apiKey: string) {
    if (LayerSwapApiClient.apiBaseEndpoint !== LAYERSWAP_API_URL) return undefined
    return Object.entries(LAYERSWAP_API_KEYS).find(([, key]) => key === apiKey)?.[0]
}

async function fetchSettingsCatalog(version: string): Promise<LayerSwapSettings | null> {
    try {
        const res = await fetch(`${SETTINGS_CATALOG_URL}?version=${version}`, { signal: AbortSignal.timeout?.(CATALOG_TIMEOUT_MS) })
        return res.ok ? inflateSettings(await res.json()) : null
    } catch {
        return null
    }
}

/**
 * Browser-side settings load. The built-in API keys read the CDN-cached catalog;
 * partner keys, custom API hosts and catalog failures use the API directly.
 */
export async function getClientSettings(apiKey: string): Promise<LayerSwapSettings | null> {
    const version = resolveCatalogVersion(apiKey)
    if (!version) return getSettings(apiKey)

    LayerSwapApiClient.apiKey = apiKey
    const [settings, featureFlags] = await Promise.all([
        fetchSettingsCatalog(version).then(catalog => catalog ?? getSettings(apiKey, { includeFeatureFlags: false })),
        fetchExtendedRouteFlags(),
    ])
    return settings && { ...settings, featureFlags }
}
