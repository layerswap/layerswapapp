import Link from 'next/link'
import { ArrowRight, ChevronLeft } from 'lucide-react'
import type { NetworkLink } from '@/lib/networkSeo/catalogue'
import NetworkCard from './NetworkCard'
import NetworkIcon from './NetworkIcon'
import TransferLayout from './TransferLayout'
import { WidgetWrapper } from './WidgetWrapper'

export type UnavailableNetwork = Pick<NetworkLink, 'slug' | 'name' | 'logo'> & { popular: NetworkLink[] }

export default function NetworkUnavailable({ slug, name, logo, popular }: UnavailableNetwork) {
    return <TransferLayout canonicalUrl={`https://layerswap.io/transfer/${slug}`} metadata={{
        title: `${name} Bridge | Layerswap`,
        description: `Transfers to and from ${name} are unavailable on Layerswap right now. You can still bridge between other networks.`,
    }}><main>
        <section className="pb-16 pt-12 lg:pb-20 lg:pt-20" aria-labelledby="network-heading">
            <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                <Link href="/networks" className="-ml-3 -mt-2.5 mb-5.5 flex min-h-10 w-fit items-center rounded-[14px] px-3 py-2 text-sm font-medium text-primary-text transition-colors hover:bg-secondary-500">
                    <ChevronLeft className="mr-2 size-4" aria-hidden="true" />All networks
                </Link>
                <div className="grid items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,488px)] lg:gap-24">
                    <div className="max-w-xl max-lg:mx-auto max-lg:text-center">
                        <div className="mb-6 flex h-12 max-lg:justify-center"><NetworkIcon name={name} logo={logo} size={48} className="rounded-lg" priority /></div>
                        <h1 id="network-heading" className="text-balance text-4xl font-semibold md:text-6xl">{name} bridge</h1>
                        <p className="text-secondary-text mt-6 max-w-md text-balance text-lg max-lg:mx-auto">Transfers to and from {name} are <strong className="text-primary-text font-medium">unavailable right now</strong>. You can still bridge between other networks.</p>
                    </div>
                    <div id="transfer-widget" className="min-h-[460px] min-w-0 max-lg:mx-auto max-lg:mt-12 max-lg:w-full max-lg:max-w-[488px]"><WidgetWrapper /></div>
                </div>
            </div>
        </section>
        <section className="pb-16 md:pb-32" aria-labelledby="popular-heading">
            <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                <h2 id="popular-heading" className="text-balance text-4xl font-semibold tracking-tight">Try another network</h2>
                <ul className="mt-12 grid gap-4 max-sm:gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {popular.map(network => <NetworkCard key={network.slug} network={network} />)}
                </ul>
                <div className="mt-6 flex justify-end">
                    <Link href="/networks" className="-mr-2 inline-flex min-h-10 items-center gap-1.5 px-2 text-sm font-semibold text-secondary-text hover:text-primary-text">All networks <ArrowRight className="size-4" aria-hidden="true" /></Link>
                </div>
            </div>
        </section>
    </main></TransferLayout>
}
