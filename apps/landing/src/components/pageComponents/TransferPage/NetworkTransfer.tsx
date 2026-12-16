import Link from 'next/link'
import type { ReactNode } from 'react'
import * as AccordionPrimitive from '@radix-ui/react-accordion'
import { ArrowRight, ArrowUp, ArrowUpRight, ChevronDown, ChevronLeft, Search } from 'lucide-react'
import { Accordion, AccordionItem, AccordionTrigger } from '@/components/ui/AccordionPrimitive'
import type { NetworkPage } from '@/lib/networkSeo/catalogue'
import type { NetworkPageContent } from '@/lib/networkSeo/content'
import type { BridgeRoute, NetworkRoutes as Routes } from '@/lib/networkSeo/routes'
import NetworkRoutes from './NetworkRoutes'
import NetworkTokens from './NetworkTokens'
import NetworkIcon from './NetworkIcon'
import { AppHeader, AppShell, SwapForm, TokenRow, TransferHistory, networkRow, type Endpoint, type Transfer } from './appUi'
import { illustrationCell, illustrationTilt, pageContainer, primaryButton, quartzTheme, textLink } from './quartz'

// Tailark Quartz: Libre hero, how-it-works-1, description-list-1/2, Libre FAQ and CTA. Illustrations are copies of the Layerswap app UI.

function Resources({ resources, className = '' }: { resources: NetworkPageContent['resources']; className?: string }) {
    return <ul className={`space-y-2 ${className}`}>{resources.map(resource => <li key={resource.href}>
        <Link className={`${textLink} inline-flex items-center gap-1`} href={resource.href}>{resource.label}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
    </li>)}</ul>
}

// The three tilted step cards are the same height, 316px, in a 340px cell (24px top padding), as in Tailark
// how-it-works-1. Content past 316px is cut off under the fade.
const stepCard = 'h-[316px]'

// Step 1: the app's token picker, with this network open in its "All Networks" list.
function PickerIllustration({ name, logo, tokens }: { name: string; logo: string | null; tokens: NetworkPage['tokens'] }) {
    return <AppShell frameClassName={stepCard} className="space-y-2">
        <div className="flex h-10 items-center gap-2 rounded-lg bg-secondary-500 px-2 text-primary-text-placeholder">
            <Search className="size-4 shrink-0" /><span className="truncate">Search by token and network</span>
        </div>
        <div className="pl-1 pt-1 text-base leading-5 text-primary-text-muted">All Networks</div>
        <div className={networkRow}>
            <NetworkIcon name={name} logo={logo} size={36} />
            <span className="truncate text-base">{name}</span>
            <ChevronDown className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-secondary-text" />
        </div>
        <div className="rounded-xl bg-secondary-500 p-2">
            {tokens.slice(0, 5).map(token => <TokenRow key={token.symbol} name={name} logo={logo} symbol={token.symbol} tokenLogo={token.logo} />)}
        </div>
    </AppShell>
}

// Step 2: the app's swap form with the example route selected, before an amount is entered.
function ReviewIllustration({ from, to }: { from: Endpoint | null; to: Endpoint | null }) {
    if (!from && !to) return null
    return <AppShell frameClassName={stepCard} className="space-y-2">
        <AppHeader />
        <SwapForm from={from} to={to} />
    </AppShell>
}

// Step 3: the app's transactions list, with the newest transfer still on its way.
function HistoryIllustration({ transfers }: { transfers: Transfer[] }) {
    if (!transfers.length) return null
    return <AppShell frameClassName={stepCard}>
        <TransferHistory transfers={transfers} />
    </AppShell>
}

// Anchored sections stop below the site header.
const sectionScroll = 'scroll-mt-14'

export default function NetworkTransfer({ network, content, routes, onSelectRoute, onMoreRoutes, widget }: {
    network: NetworkPage; content: NetworkPageContent; routes: Routes
    onSelectRoute: (route: BridgeRoute, direction: 'to' | 'from') => void; onMoreRoutes: (direction: 'to' | 'from') => void; widget: ReactNode
}) {
    const { name, direction } = content
    const available = network.canSend || network.canReceive
    const priority = new Map([['ETH', 0], ['USDC', 1], ['USDT', 2]])
    const tokens = network.tokens.filter(token => direction === 'to' ? token.canReceive : token.canSend)
        .sort((a, b) => (priority.get(a.symbol) ?? 3) - (priority.get(b.symbol) ?? 3))
    // Steps 2 and 3 show the first example route; without one, only this network's side of the transfer.
    const examples = routes.groups.find(group => group.direction === direction)?.routes ?? []
    const route = examples[0]
    const token = ['USDC', 'USDT'].map(symbol => tokens.find(token => token.symbol === symbol)).find(Boolean) ?? tokens[0]
    const endpoint = (token: NetworkPage['tokens'][number]): Endpoint => ({ name, logo: network.logo, symbol: token.symbol, tokenLogo: token.logo })
    const local = token ? endpoint(token) : null
    const from = route ? route.from : direction === 'from' ? local : null
    const to = route ? route.to : direction === 'to' ? local : null
    const transfers: Transfer[] = examples.length ? examples.slice(0, 4)
        : tokens.slice(0, 4).map(token => direction === 'to' ? { from: null, to: endpoint(token) } : { from: endpoint(token), to: null })
    const steps = [
        {
            title: 'Choose your route',
            description: <>Pick your tokens, with <span className="text-foreground font-medium">{name} as the {direction === 'to' ? 'destination' : 'source'}</span>.</>,
            illustration: <PickerIllustration name={name} logo={network.logo} tokens={tokens} />,
        },
        {
            title: 'Review your transfer',
            description: <>Enter your address, then check the <span className="text-foreground font-medium">fees and time</span>.</>,
            illustration: <ReviewIllustration from={from} to={to} />,
        },
        {
            title: 'Send and follow along',
            description: <>Send your tokens and <span className="text-foreground font-medium">track your transfer</span> until it arrives.</>,
            illustration: <HistoryIllustration transfers={transfers} />,
        },
    ]
    return <main className={quartzTheme}>
        <section className="relative overflow-hidden pb-16 pt-12 lg:pb-20 lg:pt-20" aria-labelledby="network-heading">
            <div className={pageContainer}>
                {/* The back button of the Layerswap explorer (apps/explorer/helpers/BackButton.tsx), as a link. */}
                <Link href="/networks" className="-ml-3 -mt-2.5 mb-5.5 flex min-h-10 w-fit items-center rounded-xl px-3 py-2 text-sm font-medium text-primary-text transition-colors hover:bg-secondary-500">
                    <ChevronLeft className="mr-2 size-4" aria-hidden="true" />All networks
                </Link>
                {/* Top-aligned so the heading lines up with the widget, which is taller than the copy. */}
                <div className="grid items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,488px)] lg:gap-24">
                    <div className="max-w-xl max-lg:mx-auto max-lg:text-center">
                        <NetworkIcon name={name} logo={network.logo} size={48} className="mb-6" />
                        <h1 id="network-heading" className="text-balance text-4xl font-semibold md:text-6xl">{available ? `Bridge ${direction} ${name}` : `${name} bridge`}</h1>
                        <p className="text-muted-foreground mb-6 mt-6 max-w-md text-balance text-lg max-lg:mx-auto">{available
                            ? 'Pick a route and check the fees before you send.'
                            : content.introduction}</p>
                        {tokens.length ? <div className="mt-12 grid max-w-sm grid-cols-[2fr_3fr] max-lg:mx-auto sm:grid-cols-2">
                            <div className="space-y-2 *:block">
                                <span className="text-base font-semibold sm:text-lg">{tokens.length} <span className="text-muted-foreground">{tokens.length === 1 ? 'token' : 'tokens'}</span></span>
                                <p className="text-muted-foreground text-balance text-sm"><strong className="text-foreground font-medium">Ready to transfer</strong> {direction} {name}.</p>
                            </div>
                            <div className="space-y-2 *:block">
                                <span className="text-base font-semibold sm:text-lg">{tokens.slice(0, 3).map(token => token.symbol).join(' · ')}</span>
                                <p className="text-muted-foreground text-balance text-sm">{tokens.length > 3
                                    ? <><a className="text-foreground font-medium hover:underline" href="#tokens">+{tokens.length - 3} more</a> in the token list.</>
                                    : <><a className="text-foreground font-medium hover:underline" href="#tokens">See the token list</a>.</>}</p>
                            </div>
                        </div> : null}
                    </div>
                    <div className="relative min-w-0 max-lg:mx-auto max-lg:mt-12 max-lg:w-full max-lg:max-w-[488px]">{widget}</div>
                </div>
            </div>
        </section>
        {/* Set apart from the hero by space alone. */}
        <section id="how-to-bridge" className={sectionScroll} aria-labelledby="steps-heading">
            <div className={`@container pb-16 pt-20 md:pb-24 md:pt-32 ${pageContainer}`}>
                <div className="@max-4xl:max-w-sm mx-auto">
                    <h2 id="steps-heading" className="text-foreground mx-auto mb-16 max-w-xl text-balance text-center text-4xl font-semibold tracking-tight">How to bridge {direction} {name}</h2>
                    <ol className="@max-4xl:gap-16 @4xl:grid-cols-3 @4xl:gap-x-10 grid">
                        {steps.map((step, index) => <li key={step.title} className="row-span-2 grid grid-rows-subgrid gap-8">
                            <div className="@4xl:pr-8">
                                <h3 className="text-balance text-lg font-semibold"><span className="text-muted-foreground self-center font-mono text-sm">{index + 1}.</span> {step.title}</h3>
                                <p className="text-muted-foreground mt-2">{step.description}</p>
                            </div>
                            <div className={illustrationCell} aria-hidden="true">
                                <div className={illustrationTilt}>{step.illustration}</div>
                            </div>
                        </li>)}
                    </ol>
                </div>
            </div>
        </section>
        <NetworkRoutes name={name} routes={routes} onSelect={onSelectRoute} onMore={onMoreRoutes} />
        <NetworkTokens name={name} logo={network.logo} tokens={network.tokens} />
        {content.sections.length ? <section className="bg-background py-16 md:py-32" aria-labelledby="network-guide-heading">
            <div className={pageContainer}>
                <div className="grid gap-6 md:grid-cols-2 md:gap-12 lg:grid-cols-3 lg:gap-24">
                    <div>
                        <h2 id="network-guide-heading" className="text-foreground text-balance text-4xl font-semibold tracking-tight">Your guide to {name}</h2>
                        <p className="text-muted-foreground mt-4 text-balance">{content.overview || 'Know your network before you make your move.'}</p>
                        {content.resources.length ? <Resources resources={content.resources} className="mt-6" /> : null}
                    </div>
                    <div className="@container lg:col-span-2">
                        <dl className="@md:grid-cols-2 grid gap-6 *:space-y-2">{content.sections.map(section => <div key={section.title}>
                            <dt className="text-foreground font-semibold">{section.title}</dt>
                            {section.paragraphs.map(paragraph => <dd key={paragraph} className="text-muted-foreground">{paragraph}</dd>)}
                        </div>)}</dl>
                    </div>
                </div>
            </div>
        </section> : content.resources.length ? <section className="bg-background py-16 md:py-32" aria-labelledby="network-resources-heading">
            <div className={pageContainer}>
                <div className="grid gap-6 md:grid-cols-2 md:gap-12 lg:gap-24">
                    <h2 id="network-resources-heading" className="text-foreground text-balance text-4xl font-semibold tracking-tight">More about {name}</h2>
                    <Resources resources={content.resources} />
                </div>
            </div>
        </section> : null}
        <section id="faqs" className={`border-b pb-16 md:pb-32 ${sectionScroll}`} aria-labelledby="faq-heading">
            <div className={pageContainer}>
                <div className="grid gap-8 md:grid-cols-5 md:gap-12 lg:gap-24">
                    <div className="max-w-lg md:col-span-2">
                        <h2 id="faq-heading" className="text-foreground text-4xl font-semibold">Frequently asked questions</h2>
                        <p className="text-muted-foreground mt-4 text-balance text-lg">Frequently asked questions about bridging {direction} {name}.</p>
                        <p className="text-muted-foreground mt-6">Can’t find your answer? Visit the <Link className={textLink} href="/help">Help Center</Link>.</p>
                    </div>
                    <div className="md:col-span-3">
                        <Accordion type="single" collapsible>
                            {content.faqs.map((faq, index) => <AccordionItem key={faq.question} value={`faq-${index}`}
                                className="my-0 rounded-none border-none bg-transparent px-0">
                                <AccordionTrigger className="focus-visible:ring-ring/50 [&>svg]:text-muted-foreground flex flex-1 cursor-pointer items-start justify-between gap-4 rounded-none py-4 text-left text-base font-medium outline-none transition-none hover:no-underline focus-visible:ring-[3px] [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:translate-y-0.5">{faq.question}</AccordionTrigger>
                                {/* Every answer is in the server HTML. The height is animated on an inner element, since Radix
                                    switches off transitions on its own one while measuring it. */}
                                <AccordionPrimitive.Content forceMount className="group/answer">
                                    <div className="invisible grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity,visibility] duration-300 ease-in-out group-data-[state=open]/answer:visible group-data-[state=open]/answer:grid-rows-[1fr] group-data-[state=open]/answer:opacity-100 motion-reduce:transition-none">
                                        <div className="min-h-0 overflow-hidden"><p className="text-muted-foreground pb-5 pr-8">{faq.answer}</p></div>
                                    </div>
                                </AccordionPrimitive.Content>
                            </AccordionItem>)}
                        </Accordion>
                    </div>
                </div>
            </div>
        </section>
        <section className="relative" aria-labelledby="closing-heading">
            <div className={`relative ${pageContainer}`}>
                <div className="relative overflow-hidden px-0 py-16 md:px-32 md:py-24">
                    <div className="relative text-center">
                        <NetworkIcon name={name} logo={network.logo} size={48} className="mb-6" />
                        <h2 id="closing-heading" className="text-balance text-4xl font-semibold tracking-tight md:text-5xl">{available ? `Bridge ${direction} ${name}` : 'Explore another network'}</h2>
                        <p className="text-muted-foreground mb-6 mt-4 text-balance">{available ? 'Choose your tokens, review the fees, and start your transfer.' : `Transfers involving ${name} are currently unavailable.`}</p>
                        <a className={`${primaryButton} min-h-10! px-3! py-2!`} href={available ? '#transfer-widget' : '/networks'}>
                            {available ? <>Back to bridge <ArrowUp size={18} aria-hidden="true" /></> : <>Browse networks <ArrowRight size={18} aria-hidden="true" /></>}
                        </a>
                    </div>
                </div>
            </div>
        </section>
    </main>
}
