import type { GetStaticPaths, GetStaticProps, InferGetStaticPropsType } from 'next'
import { useMemo, useState } from 'react'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'
import Footer from '@/components/pageComponents/Footer'
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper'
import NetworkTransfer from '@/components/pageComponents/TransferPage/NetworkTransfer'
import { chooseRoute, openPicker } from '@/components/pageComponents/TransferPage/openPicker'
import { transferInitialValues, type NetworkPage } from '@/lib/networkSeo/catalogue'
import { networkPageContent, type NetworkPageContent } from '@/lib/networkSeo/content'
import { fetchNetworkCatalogue, fetchNetworkRoutes, refreshSeconds } from '@/lib/networkSeo/server'
import { routeInitialValues, routeKey, type BridgeRoute, type NetworkRoutes } from '@/lib/networkSeo/routes'

type Props = { network: NetworkPage; content: NetworkPageContent; routes: NetworkRoutes }

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' })

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
    const networks = await fetchNetworkCatalogue()
    const network = networks.find(network => network.slug === params?.network)
    if (!network) return { notFound: true, revalidate: refreshSeconds }
    const routes = await fetchNetworkRoutes(network, networks)
    return { props: { network, content: networkPageContent(network), routes }, revalidate: refreshSeconds }
}

export default function NetworkBridgePage(props: InferGetStaticPropsType<typeof getStaticProps>) {
    return <NetworkBridgeContent key={props.network.id} {...props} />
}

function NetworkBridgeContent({ network, content, routes }: Props) {
    const [selectedRoute, setSelectedRoute] = useState<{ key: string } | null>(null)
    const initialValues = useMemo(() => {
        const route = routes.groups.flatMap(group => group.routes).find(route => routeKey(route) === selectedRoute?.key)
        if (route) return routeInitialValues(route)
        const values = transferInitialValues(network)
        const token = (direction: 'to' | 'from') => routes.groups.find(group => group.direction === direction)?.routes[0]?.[direction].symbol
        return values && ('to' in values ? { ...values, toAsset: token('to') } : { ...values, fromAsset: token('from') })
    }, [network, routes, selectedRoute])
    async function selectRoute(route: BridgeRoute, direction: 'to' | 'from') {
        if (!await chooseRoute(network.name, direction, route)) setSelectedRoute({ key: routeKey(route) })
    }
    return (
        <TransferLayout canonicalUrl={`https://layerswap.io/transfer/${network.slug}`} metadata={content} contentClassName="flex-1" footer={<Footer />}>
            <NetworkTransfer network={network} content={content} routes={routes} onSelectRoute={selectRoute} onMoreRoutes={direction => openPicker(network.name, direction)}
                widget={initialValues ? <div className="lg:min-h-[677px]">
                    <div id="transfer-widget" role="group" tabIndex={-1} aria-label={`${content.name} bridge widget`} className="min-h-[460px] w-full scroll-mt-24 rounded-[20px] outline-none">
                        <WidgetWrapper initialValues={initialValues} className="w-full" />
                    </div>
                </div> : <div className="bg-secondary-500 ring-secondary-300 shadow-black/6.5 rounded-[20px] p-8 shadow ring" role="status">
                    <h2 className="text-2xl font-semibold tracking-tight">Transfers currently unavailable</h2>
                    <p className="text-secondary-text mt-3">Transfers to and from {content.name} are currently unavailable. Check back before sending funds.</p>
                </div>} />
        </TransferLayout>
    )
}
