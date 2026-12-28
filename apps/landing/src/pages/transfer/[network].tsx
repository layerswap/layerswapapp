import type { SwapWidgetHandle, WidgetConfig } from '@layerswap/widget-js'
import { waitUntil } from '@vercel/functions'
import type { GetStaticPaths, GetStaticProps, InferGetStaticPropsType } from 'next'
import { useMemo, useRef, useState } from 'react'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper'
import NetworkTransfer from '@/components/pageComponents/TransferPage/NetworkTransfer'
import { scrollToWidget } from '@/components/pageComponents/TransferPage/scrollToWidget'
import { networkSummary, transferInitialValues, type NetworkSummary } from '@/lib/networkSeo/catalogue'
import { networkPageContent, type NetworkPageContent } from '@/lib/networkSeo/content'
import { notifyIndexNow } from '@/lib/networkSeo/indexNow'
import { fetchNetworkCatalogue, fetchNetworkRoutes, refreshSeconds } from '@/lib/networkSeo/server'
import { routeInitialValues, type NetworkRoutes } from '@/lib/networkSeo/routes'

type Props = { network: NetworkSummary; content: NetworkPageContent; routes: NetworkRoutes }

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' })

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
    const networks = await fetchNetworkCatalogue()
    const network = networks.find(network => network.slug === params?.network)
    if (!network) return { notFound: true, revalidate: refreshSeconds }
    const routes = await fetchNetworkRoutes(network, networks)
    const props = { network: networkSummary(network), content: networkPageContent(network), routes }
    if (network.canSend || network.canReceive) {
        waitUntil(notifyIndexNow(network.slug, props))
    }
    return { props, revalidate: refreshSeconds }
}

export default function NetworkBridgePage(props: InferGetStaticPropsType<typeof getStaticProps>) {
    return <NetworkBridgeContent key={props.network.id} {...props} />
}

function NetworkBridgeContent({ network, content, routes }: Props) {
    const widgetRef = useRef<SwapWidgetHandle>(null)
    const [selectedValues, setSelectedValues] = useState<WidgetConfig['initialValues'] | null>(null)
    const initialValues = useMemo(() => {
        if (selectedValues) return selectedValues
        const values = transferInitialValues(network)
        const token = (direction: 'to' | 'from') => routes.groups.find(group => group.direction === direction)?.routes[0]?.[direction].symbol
        return values && ('to' in values ? { ...values, toAsset: token('to') } : { ...values, fromAsset: token('from') })
    }, [network, routes, selectedValues])
    function showRoute(route: WidgetConfig['initialValues']) {
        scrollToWidget()
        if (widgetRef.current) widgetRef.current.setRoute(route)
        else setSelectedValues(route)
    }
    async function showMoreRoutes(direction: 'to' | 'from') {
        await scrollToWidget()
        widgetRef.current?.setRoute({ [direction]: network.id, openPicker: direction === 'to' ? 'from' : 'to' })
    }
    return (
        <TransferLayout canonicalUrl={`https://layerswap.io/transfer/${network.slug}`} metadata={content}>
            <NetworkTransfer network={network} content={content} routes={routes} onSelectRoute={route => showRoute(routeInitialValues(route))} onMoreRoutes={showMoreRoutes}
                onSelectToken={({ symbol, canReceive }) => showRoute(canReceive ? { to: network.id, toAsset: symbol } : { from: network.id, fromAsset: symbol })}
                widget={initialValues ? <div className="lg:min-h-[677px]">
                    <div id="transfer-widget" role="group" tabIndex={-1} aria-label={`${content.name} bridge widget`} className="min-h-[460px] w-full scroll-mt-24 rounded-[20px] outline-none">
                        <WidgetWrapper initialValues={initialValues} widgetRef={widgetRef} />
                    </div>
                </div> : <div className="bg-secondary-500 ring-secondary-300 shadow-black/6.5 rounded-[20px] p-8 shadow ring" role="status">
                    <h2 className="text-2xl font-semibold tracking-tight">Transfers currently unavailable</h2>
                    <p className="text-secondary-text mt-3">Transfers to and from {content.name} are currently unavailable. Check back before sending funds.</p>
                </div>} />
        </TransferLayout>
    )
}
