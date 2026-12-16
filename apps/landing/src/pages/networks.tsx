import Link from 'next/link'
import { useState } from 'react'
import { Search, X } from 'lucide-react'
import type { GetStaticProps, InferGetStaticPropsType } from 'next'
import Footer from '@/components/pageComponents/Footer'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'
import NetworkIcon from '@/components/pageComponents/TransferPage/NetworkIcon'
import { fetchNetworkCatalogue, networkRevalidateSeconds } from '@/lib/networkSeo/server'
import type { NetworkPage } from '@/lib/networkSeo/catalogue'
import { quartzTheme, secondaryButton } from '@/components/pageComponents/TransferPage/quartz'

type NetworkLink = Pick<NetworkPage, 'slug' | 'name' | 'logo' | 'canSend' | 'canReceive'> & {
    tokenPreview: string[]
    tokenCount: number
}

export const getStaticProps: GetStaticProps<{ networks: NetworkLink[] }> = async () => {
    const catalogue = await fetchNetworkCatalogue()
    const tokenPriority = new Map([['ETH', 0], ['USDC', 1], ['USDT', 2]])
    const networks = catalogue
        .filter(network => network.canSend || network.canReceive)
        .map(network => {
            const tokens = network.tokens
                .filter(token => token.canSend || token.canReceive)
                .map(token => token.symbol)
                .sort((a, b) => (tokenPriority.get(a) ?? 3) - (tokenPriority.get(b) ?? 3))
            return {
                slug: network.slug, name: network.name, logo: network.logo,
                canSend: network.canSend, canReceive: network.canReceive,
                tokenPreview: tokens.slice(0, 3), tokenCount: tokens.length,
            }
        })
    return {
        props: { networks },
        revalidate: networkRevalidateSeconds(),
    }
}

// One card of Tailark Quartz integrations-1: logo, name, description. On phones it is a row with the logo on the left,
// as in the Layerswap app's network list, which keeps the long list short.
function NetworkCard({ network }: { network: NetworkLink }) {
    const more = network.tokenCount - network.tokenPreview.length
    return <li className="bg-card text-card-foreground ring-border shadow-black/6.5 hover:bg-secondary-400 relative cursor-pointer rounded-xl transition-colors duration-200 p-6 shadow ring max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:p-3">
        <NetworkIcon name={network.name} logo={network.logo} size={32} />
        <div className="space-y-2 pt-6 max-sm:min-w-0 max-sm:space-y-0 max-sm:pt-0">
            <h2 className="text-base font-medium">
                <Link href={`/transfer/${network.slug}`} prefetch={false} className="before:absolute before:inset-0">{network.name} bridge</Link>
            </h2>
            <p className="text-muted-foreground line-clamp-2 max-sm:line-clamp-1 max-sm:text-sm">
                <span className="sr-only">Tokens: </span>{network.tokenPreview.join(', ')}{more > 0 ? <> and {more} more<span className="sr-only"> tokens</span></> : null}
                {network.canSend && network.canReceive ? null : <>. {network.canReceive ? 'Receive only' : 'Send only'}</>}
            </p>
        </div>
    </li>
}

export default function Networks({ networks }: InferGetStaticPropsType<typeof getStaticProps>) {
    // Start with no search query so all available networks are in the server HTML.
    const [search, setSearch] = useState('')
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const filteredNetworks = networks.filter(network => {
        const text = `${network.name} bridge ${network.slug}`.toLowerCase()
        return terms.every(term => text.includes(term))
    })
    function clearSearch() {
        setSearch('')
    }

    return (
        <TransferLayout canonicalUrl="https://layerswap.io/networks" contentClassName="flex-1" footer={<Footer />} metadata={{
            title: 'Supported Bridge Networks | Layerswap',
            description: 'Explore Layerswap bridge networks, supported tokens, and transfer guides. Choose a network to check availability and start your transfer.',
        }}>
            <main className={quartzTheme}>
                {/* Tailark Quartz hero-section-1 intro, with the search in place of its buttons. */}
                <section className="relative pt-24 pb-12 max-sm:pb-6 max-sm:pt-4 lg:pt-16">
                    <div className="relative z-10 mx-auto max-w-5xl px-6 max-sm:px-5">
                        <div className="text-center">
                            <h1 className="mx-auto mt-8 max-w-xl text-balance text-4xl font-semibold tracking-tight md:text-5xl">Explore bridge networks</h1>
                            <p className="text-muted-foreground mx-auto mb-8 mt-4 max-w-xl text-balance text-lg">Choose a network to explore supported tokens, read its transfer guide, and check the current quote in Layerswap.</p>
                            <div role="search" className="bg-secondary-500 focus-within:bg-secondary-300 relative mx-auto flex h-10 max-w-sm max-sm:max-w-none items-center rounded-lg px-2">
                                <label htmlFor="network-search" className="sr-only">Search networks</label>
                                <Search className="text-secondary-text size-4 shrink-0" aria-hidden="true" />
                                {/* Focus shows as the lighter field, as in the Layerswap app. */}
                                <input
                                    id="network-search"
                                    type="search"
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                    onKeyDown={event => { if (event.key === 'Escape') clearSearch() }}
                                    placeholder="Search networks"
                                    autoComplete="off"
                                    spellCheck={false}
                                    aria-controls="network-results"
                                    className="text-primary-text placeholder:text-primary-text-placeholder block w-full appearance-none border-0 bg-transparent px-2 py-2 text-base outline-none focus:ring-0 focus-visible:outline-none! [&::-webkit-search-cancel-button]:appearance-none"
                                />
                                {search ? <button type="button" onClick={clearSearch} aria-label="Clear search"
                                    className="text-secondary-text hover:text-primary-text inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md">
                                    <X className="size-4" aria-hidden="true" />
                                </button> : null}
                            </div>
                        </div>
                    </div>
                </section>
                <section id="network-results" className="bg-background pb-24">
                    <div className="mx-auto max-w-5xl px-6 max-sm:px-5">
                        {filteredNetworks.length ? <ul className="grid gap-4 max-sm:gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredNetworks.map(network => <NetworkCard key={network.slug} network={network} />)}
                        </ul> : <div className="bg-card text-card-foreground ring-border shadow-black/6.5 rounded-xl p-6 text-center shadow ring">
                            <h2 className="text-foreground font-semibold">No networks found</h2>
                            <p className="text-muted-foreground mt-3">Try another network name.</p>
                            <button type="button" onClick={clearSearch} className={`${secondaryButton} mt-6`}>Show all networks</button>
                        </div>}
                    </div>
                </section>
            </main>
        </TransferLayout>
    )
}
