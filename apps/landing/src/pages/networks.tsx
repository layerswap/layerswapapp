import { useState } from 'react'
import type { GetStaticProps, InferGetStaticPropsType } from 'next'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'
import NetworkCard from '@/components/pageComponents/TransferPage/NetworkCard'
import AppSearch from '@/components/pageComponents/TransferPage/AppSearch'
import { fetchNetworkCatalogue, refreshSeconds } from '@/lib/networkSeo/server'
import { networkLink, type NetworkLink } from '@/lib/networkSeo/catalogue'

export const getStaticProps: GetStaticProps<{ networks: NetworkLink[] }> = async () => {
    const catalogue = await fetchNetworkCatalogue()
    const networks = catalogue
        .filter(network => network.canSend || network.canReceive)
        .map(networkLink)
    return {
        props: { networks },
        revalidate: refreshSeconds,
    }
}

export default function Networks({ networks }: InferGetStaticPropsType<typeof getStaticProps>) {
    const [search, setSearch] = useState('')
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const filteredNetworks = networks.filter(network => {
        const text = `${network.name} bridge ${network.slug}`.toLowerCase()
        return terms.every(term => text.includes(term))
    })

    return (
        <TransferLayout canonicalUrl="https://layerswap.io/networks" metadata={{
            title: 'Supported Bridge Networks | Layerswap',
            description: 'Explore Layerswap bridge networks, supported tokens, and transfer guides. Choose a network to check availability and start your transfer.',
        }}>
            <main>
                <section className="relative pt-24 pb-12 max-sm:pb-6 max-sm:pt-4 lg:pt-16">
                    <div className="relative z-10 mx-auto max-w-5xl px-6 max-sm:px-5">
                        <div className="text-center">
                            <h1 className="mx-auto mt-8 max-w-xl text-balance text-4xl font-semibold tracking-tight md:text-5xl">Explore bridge networks</h1>
                            <p className="text-secondary-text mx-auto mb-8 mt-4 max-w-xl text-balance text-lg">Choose a network to explore supported tokens, read its transfer guide, and check the current quote in Layerswap.</p>
                            <AppSearch value={search} onChange={setSearch} label="Search networks" controls="network-results" className="mx-auto max-w-sm max-sm:max-w-none" />
                        </div>
                    </div>
                </section>
                <section id="network-results" className="pb-24">
                    <div className="mx-auto max-w-5xl px-6 max-sm:px-5">
                        {filteredNetworks.length ? <ul className="grid gap-4 max-sm:gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredNetworks.map(network => <NetworkCard key={network.slug} network={network} />)}
                        </ul> : <div className="bg-secondary-500 ring-secondary-300 shadow-black/6.5 rounded-[14px] p-6 text-center shadow ring">
                            <h2 className="text-primary-text font-semibold">No networks found</h2>
                            <p className="text-secondary-text mt-3">Try another network name.</p>
                            <button type="button" onClick={() => setSearch('')} className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl bg-secondary-300 px-4 py-3 text-base font-medium text-primary-text transition-[filter] duration-200 hover:brightness-125 mt-6">Show all networks</button>
                        </div>}
                    </div>
                </section>
            </main>
        </TransferLayout>
    )
}
