import type { GetServerSideProps } from 'next'
import { fetchNetworkCatalogue, fetchTopRoutes } from '@/lib/networkSeo/server'

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
    const networks = await fetchNetworkCatalogue().catch(() => null)
    const topRoutes = networks ? await fetchTopRoutes(networks) : []
    // Include only real, indexable landing pages owned by this app.
    const paths = [
        '/',
        '/networks',
        ...(networks ?? []).filter(network => network.canSend || network.canReceive).map(network => `/transfer/${network.slug}`),
        ...topRoutes.map(({ from, to }) => `/transfer/${from.slug}-to-${to.slug}`),
        '/help',
    ]
    const urls = paths.map((path) => `<url><loc>https://layerswap.io${path}</loc></url>`).join('')
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', topRoutes.length ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60')
    res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`)
    return { props: {} }
}

export default function Sitemap() {
    return null
}
