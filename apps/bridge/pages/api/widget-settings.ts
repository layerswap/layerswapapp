import type { NextApiRequest, NextApiResponse } from 'next';
import { LAYERSWAP_API_KEYS } from '@layerswap/utils';
import { compactSettings, getSettings } from '@layerswap/widget';
import { LayerswapApiClient } from '@layerswap/widget/internal';
import { bridgeApiUrl } from '../../lib/apiConfig';
import { setSettingsResponseHeaders } from '../../helpers/settingsResponse';

export const config = { maxDuration: 30 };

// A slow response still fills the cache for later visitors.
const UPSTREAM_TIMEOUT = 25_000;
// Stale longer than the settings pages, because a cold catalog delays every embed.
const CATALOG_CACHE_CONTROL = 'public, max-age=0, s-maxage=60, stale-while-revalidate=180, stale-if-error=300';

/** CDN-cached settings for embeds using the built-in API keys. Partner keys must never be served from here. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).end();
    }

    const { version, format } = req.query;
    if (format !== '2' || (version !== 'mainnet' && version !== 'testnet')) return res.status(400).end();

    LayerswapApiClient.apiBaseEndpoint = bridgeApiUrl;
    const settings = await getSettings(LAYERSWAP_API_KEYS[version], {
        includeFeatureFlags: false,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT),
    });
    const catalog = compactSettings(settings);
    const available = !!catalog && 'sourceRoutes' in catalog && !!catalog.sourceExchanges?.length
        && !!catalog.sourceRoutes?.length && !!catalog.destinationRoutes?.length;

    setSettingsResponseHeaders(res, available);
    if (!available) return res.end();
    res.setHeader('Cache-Control', CATALOG_CACHE_CONTROL);
    return res.status(200).json(catalog);
}
