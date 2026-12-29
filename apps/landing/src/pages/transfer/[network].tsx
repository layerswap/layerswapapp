import type { WidgetConfig } from '@layerswap/widget-js'
import { waitUntil } from '@vercel/functions'
import type { GetStaticPaths, GetStaticProps, InferGetStaticPropsType } from 'next'
import { useMemo, useState } from 'react'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper'
import NetworkTransfer from '@/components/pageComponents/TransferPage/NetworkTransfer'
import NetworkUnavailable, { type UnavailableNetwork } from '@/components/pageComponents/TransferPage/NetworkUnavailable'
import { chooseRoute, openPicker } from '@/components/pageComponents/TransferPage/openPicker'
import { networkLink, networkSummary, transferInitialValues, type NetworkSummary, type PageToken } from '@/lib/networkSeo/catalogue'
import { bridgePageContent, networkPageContent, type NetworkPageContent } from '@/lib/networkSeo/content'
import { notifyIndexNow } from '@/lib/networkSeo/indexNow'
import { fetchNetworkCatalogue, fetchNetworkRoutes, fetchRouteFacts, fetchTopRoutes, refreshSeconds } from '@/lib/networkSeo/server'
import { routeInitialValues, type BridgeRoute, type NetworkRoutes } from '@/lib/networkSeo/routes'

type Props = { slug: string; network: NetworkSummary; content: NetworkPageContent; routes: NetworkRoutes; bridge: BridgeRoute | null; topRoutes: { slug: string; name: string }[] }

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' })

export const getStaticProps: GetStaticProps<Props | { unavailable: UnavailableNetwork }> = async ({ params }) => {
    const networks = await fetchNetworkCatalogue()
    const slug = String(params?.network)
    const [from, to] = slug.split('-to-').map(slug => networks.find(network => network.slug === slug))
    const network = to ?? from
    if (!network) return { notFound: true, revalidate: refreshSeconds }
    const isRoute = slug !== network.slug
    const networkPage = { redirect: { destination: `/transfer/${network.slug}`, permanent: false }, revalidate: refreshSeconds }
    if (isRoute && !(from && to)) return networkPage
    if (!isRoute && !network.canSend && !network.canReceive) {
        const popular = networks.filter(network => network.canReceive).sort((a, b) => a.rank - b.rank).slice(0, 6).map(networkLink)
        return { props: { unavailable: { slug: network.slug, name: networkPageContent(network).name, logo: network.logo, popular } }, revalidate: refreshSeconds }
    }
    const routes = await fetchNetworkRoutes(network, networks, isRoute ? from : undefined)
    const bridge = isRoute ? routes.groups[0]?.routes[0] : null
    if (isRoute && !bridge) return networkPage
    const facts = await fetchRouteFacts(routes)
    const content = bridge ? bridgePageContent(network, routes, facts, bridge) : networkPageContent(network, routes, facts)
    const topRoutes = (await fetchTopRoutes(networks))
        .filter(({ from, to }) => from === network || to === network)
        .map(({ from, to }) => ({ slug: `${from.slug}-to-${to.slug}`, name: `${from.name} to ${to.name}` }))
    const props = { slug, network: networkSummary(network), content, routes, bridge, topRoutes }
    waitUntil(notifyIndexNow(slug, props))
    return { props, revalidate: refreshSeconds }
}

export default function NetworkBridgePage(props: InferGetStaticPropsType<typeof getStaticProps>) {
    if ('unavailable' in props) return <NetworkUnavailable {...props.unavailable} />
    return <NetworkBridgeContent key={props.slug} {...props} />
}

function NetworkBridgeContent({ slug, network, content, routes, bridge, topRoutes }: Props) {
    const [selectedValues, setSelectedValues] = useState<WidgetConfig['initialValues'] | null>(null)
    const initialValues = useMemo(() => {
        if (selectedValues) return selectedValues
        if (bridge) return routeInitialValues(bridge)
        const values = transferInitialValues(network)
        const token = (direction: 'to' | 'from') => routes.groups.find(group => group.direction === direction)?.routes[0]?.[direction].symbol
        return 'to' in values ? { ...values, toAsset: token('to') } : { ...values, fromAsset: token('from') }
    }, [network, routes, bridge, selectedValues])
    async function selectRoute(route: BridgeRoute, direction: 'to' | 'from') {
        if (!await chooseRoute(network.name, direction, route)) setSelectedValues(routeInitialValues(route))
    }
    async function selectToken({ symbol, canReceive }: PageToken) {
        const direction = canReceive ? 'to' : 'from'
        if (!await chooseRoute(network.name, direction, { [direction]: { name: network.name, symbol } })) setSelectedValues(canReceive ? { to: network.id, toAsset: symbol } : { from: network.id, fromAsset: symbol })
    }
    return (
        <TransferLayout canonicalUrl={`https://layerswap.io/transfer/${slug}`} metadata={content}>
            <NetworkTransfer network={network} content={content} routes={routes} bridge={bridge} topRoutes={topRoutes} onSelectRoute={selectRoute} onMoreRoutes={direction => openPicker(network.name, direction)}
                onSelectToken={selectToken}
                widget={<div className="lg:min-h-[677px]">
                    <div id="transfer-widget" role="group" tabIndex={-1} aria-label={`${content.name} bridge widget`} className="min-h-[460px] w-full scroll-mt-24 rounded-[20px] outline-none">
                        <WidgetWrapper initialValues={initialValues} />
                    </div>
                </div>} />
        </TransferLayout>
    )
}
