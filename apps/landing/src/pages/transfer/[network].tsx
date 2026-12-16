import type { GetStaticPaths, GetStaticProps, InferGetStaticPropsType } from 'next'
import { useMemo, useState } from 'react'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'
import Footer from '@/components/pageComponents/Footer'
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper'
import NetworkTransfer from '@/components/pageComponents/TransferPage/NetworkTransfer'
import { chooseRoute, openPicker } from '@/components/pageComponents/TransferPage/openPicker'
import { widgetFrame } from '@/components/pageComponents/TransferPage/quartz'
import { transferInitialValues, type NetworkPage } from '@/lib/networkSeo/catalogue'
import { networkPageContent, type NetworkPageContent } from '@/lib/networkSeo/content'
import { fetchNetworkCatalogue, fetchNetworkRoutes, networkRevalidateSeconds } from '@/lib/networkSeo/server'
import { routeInitialValues, routeKey, type BridgeRoute, type NetworkRoutes } from '@/lib/networkSeo/routes'

type Props = { network: NetworkPage; content: NetworkPageContent; routes: NetworkRoutes }

export const getStaticPaths: GetStaticPaths = async () => {
    const networks = await fetchNetworkCatalogue()
    console.info(`[network-seo] Pre-rendering ${networks.length} network pages`)
    return { paths: networks.map(network => ({ params: { network: network.slug } })), fallback: 'blocking' }
}

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
    const networks = await fetchNetworkCatalogue()
    const network = networks.find(network => network.slug === params?.network)
    const revalidate = networkRevalidateSeconds()
    if (!network) return { notFound: true, revalidate }
    const routes = await fetchNetworkRoutes(network, networks)
    return { props: { network, content: networkPageContent(network), routes }, revalidate }
}

export default function NetworkBridgePage(props: InferGetStaticPropsType<typeof getStaticProps>) {
    // Clear a chosen example when navigating between dynamic network pages.
    return <NetworkBridgeContent key={props.network.id} {...props} />
}

function NetworkBridgeContent({ network, content, routes }: Props) {
    const [selectedRoute, setSelectedRoute] = useState<{ key: string } | null>(null)
    const initialValues = useMemo(() => {
        const route = routes.groups.flatMap(group => group.routes).find(route => routeKey(route) === selectedRoute?.key)
        if (route) return routeInitialValues(route)
        // Start on the token of the first example route, so choosing one often only fills in its other side.
        const values = transferInitialValues(network)
        const token = (direction: 'to' | 'from') => routes.groups.find(group => group.direction === direction)?.routes[0]?.[direction].symbol
        return values && ('to' in values ? { ...values, toAsset: token('to') } : { ...values, fromAsset: token('from') })
    }, [network, routes, selectedRoute])
    async function selectRoute(route: BridgeRoute, direction: 'to' | 'from') {
        // If the widget could not be set from here, load it again with the route. A fresh object reapplies the same
        // route after the user has changed the widget.
        if (!await chooseRoute(network.name, direction, route)) setSelectedRoute({ key: routeKey(route) })
    }
    return (
        <TransferLayout canonicalUrl={`https://layerswap.io/transfer/${network.slug}`} metadata={content} contentClassName="flex-1" footer={<Footer />}>
            <NetworkTransfer network={network} content={content} routes={routes} onSelectRoute={selectRoute} onMoreRoutes={direction => openPicker(network.name, direction)}
                widget={initialValues ? <div className="lg:min-h-[677px]">
                    {/* Next to the copy, the hero keeps the height the widget has with its picker or menu open, so
                        opening one does not move the page. The widget itself stays its own size. */}
                    <div id="transfer-widget" role="group" tabIndex={-1} aria-label={`${content.name} bridge widget`} className={`${widgetFrame} focus-visible:outline-ring min-h-[460px] w-full scroll-mt-24 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4`}>
                        <WidgetWrapper initialValues={initialValues} className="w-full" />
                    </div>
                </div> : <div className="bg-card ring-border shadow-black/6.5 rounded-2xl p-8 shadow ring" role="status">
                    <h2 className="text-2xl font-semibold tracking-tight">Transfers currently unavailable</h2>
                    <p className="text-muted-foreground mt-3">Transfers to and from {content.name} are currently unavailable. Check back before sending funds.</p>
                </div>} />
        </TransferLayout>
    )
}
