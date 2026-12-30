import type { GetServerSideProps } from 'next'
import { latestDate } from '@/lib/networkSeo/catalogue'
import { fetchNetworkCatalogue, fetchTopRoutes } from '@/lib/networkSeo/server'

// Update a date when the text or markup of its pages changes. A deploy alone is not a change.
const homeUpdated = '2026-12-30'
const helpUpdated = '2026-12-30'
const networkPagesUpdated = '2026-12-30'

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
    const networks = await fetchNetworkCatalogue().catch(() => null)
    const topRoutes = networks ? await fetchTopRoutes(networks) : []
    // Include only real, indexable landing pages owned by this app.
    const pages = [
        { path: '/', updated: homeUpdated },
        { path: '/networks', updated: latestDate([networkPagesUpdated, ...(networks ?? []).map(network => network.updated)]) },
        ...(networks ?? []).filter(network => network.canSend || network.canReceive).map(network => ({
            path: `/transfer/${network.slug}`, updated: latestDate([networkPagesUpdated, network.updated]),
        })),
        ...topRoutes.map(({ from, to }) => ({
            path: `/transfer/${from.slug}-to-${to.slug}`, updated: latestDate([networkPagesUpdated, from.updated, to.updated]),
        })),
        { path: '/help', updated: helpUpdated },
    ]
    const urls = pages.map(({ path, updated }) => `<url><loc>https://layerswap.io${path}</loc><lastmod>${updated}</lastmod></url>`).join('')
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', topRoutes.length ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60')
    res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`)
    return { props: {} }
}

export default function Sitemap() {
    return null
}
