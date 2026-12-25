import type { NextApiRequest, NextApiResponse } from 'next'
import { bridgeableTokens, type PageToken } from '@/lib/networkSeo/catalogue'
import { fetchNetworkCatalogue, refreshSeconds } from '@/lib/networkSeo/server'

export default async function handler(request: NextApiRequest, response: NextApiResponse<PageToken[]>) {
    const network = (await fetchNetworkCatalogue()).find(network => network.slug === request.query.network)
    if (!network) {
        response.status(404).end()
        return
    }
    response.setHeader('Cache-Control', `public, s-maxage=${refreshSeconds}, stale-while-revalidate=86400`)
    response.json(bridgeableTokens(network))
}
