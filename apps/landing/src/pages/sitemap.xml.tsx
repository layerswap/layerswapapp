import type { GetServerSideProps } from 'next'
import { bridgeNetworkLinks } from '@/content/bridgeNetworks'

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
    // Include only real, indexable landing pages owned by this app.
    const paths = [
        '/',
        ...bridgeNetworkLinks.map(({ href }) => href),
        '/help',
        '/transfer/solana',
        '/transfer/ton',
        '/transfer/sei',
        '/transfer/dai',
        '/transfer/starknet_usdc',
    ]
    const urls = paths.map((path) => `<url><loc>https://layerswap.io${path}</loc></url>`).join('')
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
    res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`)
    return { props: {} }
}

export default function Sitemap() {
    return null
}
