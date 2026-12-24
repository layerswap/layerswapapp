import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowUp, ArrowUpRight, ChevronDown, ChevronLeft, Search } from 'lucide-react'
import { Content as AccordionContent } from '@radix-ui/react-accordion'
import { Accordion, AccordionItem, AccordionTrigger } from '@/components/ui/AccordionPrimitive'
import type { NetworkPage } from '@/lib/networkSeo/catalogue'
import type { NetworkPageContent } from '@/lib/networkSeo/content'
import { listWithMore, type BridgeRoute, type NetworkRoutes as Routes } from '@/lib/networkSeo/routes'
import NetworkRoutes from './NetworkRoutes'
import NetworkTokens from './NetworkTokens'
import NetworkIcon from './NetworkIcon'
import { AppHeader, AppShell, SwapForm, TokenRow, TransferHistory, type Endpoint, type Transfer } from './AppIllustrations'

function Resources({ resources, className = '' }: { resources: NetworkPageContent['resources']; className?: string }) {
    return <ul className={`space-y-2 ${className}`}>{resources.map(resource => <li key={resource.href}>
        <Link className="text-primary-logoColor hover:text-primary-100 font-medium inline-flex items-center gap-1" href={resource.href}>{resource.label}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
    </li>)}</ul>
}

function PickerIllustration({ name, logo, tokens }: { name: string; logo: string | null; tokens: BridgeRoute['tokens'] }) {
    return <AppShell className="space-y-2">
        <div className="flex h-10 items-center gap-2 rounded-lg bg-secondary-500 px-2 text-primary-text-placeholder">
            <Search className="size-4 shrink-0" /><span className="truncate">Search by token and network</span>
        </div>
        <div className="pl-1 pt-1 text-base leading-5 text-primary-text-placeholder">All Networks</div>
        <div className="relative flex items-center gap-2 overflow-hidden rounded-xl bg-secondary-500 py-2 pl-2 pr-7">
            <NetworkIcon name={name} logo={logo} size={36} className="rounded-md" />
            <span className="truncate text-base">{name}</span>
            <ChevronDown className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-secondary-text" />
        </div>
        <div className="rounded-xl bg-secondary-500 p-2">
            {tokens.slice(0, 5).map(token => <TokenRow key={token.symbol} name={name} logo={logo} symbol={token.symbol} tokenLogo={token.logo} />)}
        </div>
    </AppShell>
}

function ReviewIllustration({ from, to }: { from: Endpoint | null; to: Endpoint | null }) {
    if (!from && !to) return null
    return <AppShell className="space-y-2">
        <AppHeader />
        <SwapForm from={from} to={to} />
    </AppShell>
}

function HistoryIllustration({ transfers }: { transfers: Transfer[] }) {
    if (!transfers.length) return null
    return <AppShell>
        <TransferHistory transfers={transfers} />
    </AppShell>
}

export default function NetworkTransfer({ network, content, routes, onSelectRoute, onMoreRoutes, onSelectToken, widget }: {
    network: NetworkPage; content: NetworkPageContent; routes: Routes
    onSelectRoute: (route: BridgeRoute, direction: 'to' | 'from') => void; onMoreRoutes: (direction: 'to' | 'from') => void
    onSelectToken: (token: NetworkPage['tokens'][number]) => void; widget: ReactNode
}) {
    const { name, direction } = content
    const available = network.canSend || network.canReceive
    const tokens = network.tokens.filter(token => direction === 'to' ? token.canReceive : token.canSend)
    const group = routes.groups.find(group => group.direction === direction)
    const examples = group?.routes ?? []
    const peers = [...examples.map(route => direction === 'to' ? route.from.name : route.to.name), ...(group?.next ?? []).map(peer => peer.name)].slice(0, 3)
    const others = (group?.total ?? 0) - peers.length
    const peerList = listWithMore(peers, others, 'network', others ? 'conjunction' : 'disjunction')
    const onlyToken = tokens.length === 1 ? tokens[0].symbol : null
    const summary = direction === 'to'
        ? `Send crypto to ${name}${peerList && ` from ${peerList}`}.${onlyToken ? ` It arrives as ${onlyToken}.` : ''}`
        : `Send ${onlyToken ?? 'crypto'} from ${name}${peerList && ` to ${peerList}`}.`
    const route = examples[0]
    const token = ['USDC', 'USDT'].map(symbol => tokens.find(token => token.symbol === symbol)).find(Boolean) ?? tokens[0]
    const endpoint = (token: NetworkPage['tokens'][number]): Endpoint => ({ name, logo: network.logo, symbol: token.symbol, tokenLogo: token.logo })
    const local = token ? endpoint(token) : null
    const from = route ? route.from : direction === 'from' ? local : null
    const to = route ? route.to : direction === 'to' ? local : null
    const transfers: Transfer[] = examples.length ? examples.slice(0, 4)
        : tokens.slice(0, 4).map(token => direction === 'to' ? { from: null, to: endpoint(token) } : { from: endpoint(token), to: null })
    const steps = [
        route ? {
            title: direction === 'to' ? 'Choose your source' : 'Choose your destination',
            description: <>Pick the <span className="text-primary-text font-medium">network and token</span> you want to {direction === 'to' ? 'send from' : 'receive'}.</>,
            illustration: <PickerIllustration name={direction === 'to' ? route.from.name : route.to.name} logo={direction === 'to' ? route.from.logo : route.to.logo} tokens={route.tokens} />,
        } : {
            title: 'Choose your route',
            description: <>Pick your tokens, with <span className="text-primary-text font-medium">{name} as the {direction === 'to' ? 'destination' : 'source'}</span>.</>,
            illustration: <PickerIllustration name={name} logo={network.logo} tokens={tokens} />,
        },
        {
            title: 'Review your transfer',
            description: <>Enter your address, then check the <span className="text-primary-text font-medium">fees and time</span>.</>,
            illustration: <ReviewIllustration from={from} to={to} />,
        },
        {
            title: 'Send and follow along',
            description: <>Send your tokens and <span className="text-primary-text font-medium">track your transfer</span> until it arrives.</>,
            illustration: <HistoryIllustration transfers={transfers} />,
        },
    ]
    return <main>
        <section className="relative overflow-hidden pb-16 pt-12 lg:pb-20 lg:pt-20" aria-labelledby="network-heading">
            <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                <Link href="/networks" className="-ml-3 -mt-2.5 mb-5.5 flex min-h-10 w-fit items-center rounded-[14px] px-3 py-2 text-sm font-medium text-primary-text transition-colors hover:bg-secondary-500">
                    <ChevronLeft className="mr-2 size-4" aria-hidden="true" />All networks
                </Link>
                <div className="grid items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,488px)] lg:gap-24">
                    <div className="max-w-xl max-lg:mx-auto max-lg:text-center">
                        <div className="mb-6 flex h-12 max-lg:justify-center"><NetworkIcon name={name} logo={network.logo} size={48} className="rounded-lg" priority /></div>
                        <h1 id="network-heading" className="text-balance text-4xl font-semibold md:text-6xl">{available ? `Bridge ${direction} ${name}` : `${name} bridge`}</h1>
                        <p className="text-secondary-text mb-6 mt-6 max-w-md text-balance text-lg max-lg:mx-auto">{available
                            ? summary
                            : content.introduction}</p>
                        {tokens.length ? <div className="mt-12 grid max-w-sm grid-cols-[2fr_3fr] max-lg:mx-auto sm:grid-cols-2">
                            <div className="space-y-2 *:block">
                                <span className="text-base font-semibold sm:text-lg">{tokens.length} <span className="text-secondary-text">{tokens.length === 1 ? 'token' : 'tokens'}</span></span>
                                <p className="text-secondary-text text-balance text-sm"><strong className="text-primary-text font-medium">Ready to transfer</strong> {direction} {name}.</p>
                            </div>
                            <div className="space-y-2 *:block">
                                <span className="text-base font-semibold sm:text-lg">{tokens.slice(0, 3).map(token => token.symbol).join(' · ')}</span>
                                <p className="text-secondary-text text-balance text-sm">{tokens.length > 3
                                    ? <><a className="text-primary-text font-medium hover:underline" href="#tokens">+{tokens.length - 3} more</a> in the token list.</>
                                    : <><a className="text-primary-text font-medium hover:underline" href="#tokens">See the token list</a>.</>}</p>
                            </div>
                        </div> : null}
                    </div>
                    <div className="relative min-w-0 max-lg:mx-auto max-lg:mt-12 max-lg:w-full max-lg:max-w-[488px]">{widget}</div>
                </div>
            </div>
        </section>
        <section id="how-to-bridge" className="scroll-mt-14" aria-labelledby="steps-heading">
            <div className="@container mx-auto w-full max-w-356 px-4 md:px-8 pb-16 pt-20 md:pb-24 md:pt-32">
                <div className="@max-4xl:max-w-sm mx-auto">
                    <h2 id="steps-heading" className="text-primary-text mx-auto mb-16 max-w-xl text-balance text-center text-4xl font-semibold tracking-tight">How to bridge {direction} {name}</h2>
                    <ol className="@max-4xl:gap-16 @4xl:grid-cols-3 @4xl:gap-x-10 grid">
                        {steps.map((step, index) => <li key={step.title} className="row-span-2 grid grid-rows-subgrid gap-8">
                            <div className="@4xl:pr-8">
                                <h3 className="text-balance text-lg font-semibold"><span className="text-secondary-text self-center font-mono text-sm">{index + 1}.</span> {step.title}</h3>
                                <p className="text-secondary-text mt-2">{step.description}</p>
                            </div>
                            <div className="perspective-dramatic @4xl:pl-4 pl-5 pt-6" aria-hidden="true">
                                <div className="rotate-y-3 -skew-y-4 mask-b-from-75% mask-radial-from-60% mask-radial-at-top-left mask-radial-[141%_141%]">{step.illustration}</div>
                            </div>
                        </li>)}
                    </ol>
                </div>
            </div>
        </section>
        <NetworkRoutes name={name} tokens={network.tokens} routes={routes} onSelect={onSelectRoute} onMore={onMoreRoutes} />
        <NetworkTokens name={name} logo={network.logo} tokens={network.tokens} onSelect={onSelectToken} />
        {content.sections.length ? <section className="py-16 md:py-32" aria-labelledby="network-guide-heading">
            <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                <div className="grid gap-6 md:grid-cols-2 md:gap-12 lg:grid-cols-3 lg:gap-24">
                    <div>
                        <h2 id="network-guide-heading" className="text-primary-text text-balance text-4xl font-semibold tracking-tight">Your guide to {name}</h2>
                        <p className="text-secondary-text mt-4 text-balance">{content.overview || 'Know your network before you make your move.'}</p>
                        {content.resources.length ? <Resources resources={content.resources} className="mt-6" /> : null}
                    </div>
                    <div className="@container lg:col-span-2">
                        <dl className="@md:grid-cols-2 grid gap-6 *:space-y-2">{content.sections.map(section => <div key={section.title}>
                            <dt className="text-primary-text font-semibold">{section.title}</dt>
                            {section.paragraphs.map(paragraph => <dd key={paragraph} className="text-secondary-text">{paragraph}</dd>)}
                        </div>)}</dl>
                    </div>
                </div>
            </div>
        </section> : content.resources.length ? <section className="py-16 md:py-32" aria-labelledby="network-resources-heading">
            <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                <div className="grid gap-6 md:grid-cols-2 md:gap-12 lg:gap-24">
                    <h2 id="network-resources-heading" className="text-primary-text text-balance text-4xl font-semibold tracking-tight">More about {name}</h2>
                    <Resources resources={content.resources} />
                </div>
            </div>
        </section> : null}
        <section id="faqs" className="scroll-mt-14 border-secondary-300 border-b pb-16 md:pb-32" aria-labelledby="faq-heading">
            <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                <div className="grid gap-8 md:grid-cols-5 md:gap-12 lg:gap-24">
                    <div className="max-w-lg md:col-span-2">
                        <h2 id="faq-heading" className="text-primary-text text-4xl font-semibold">Frequently asked questions</h2>
                        <p className="text-secondary-text mt-4 text-balance text-lg">Frequently asked questions about bridging {direction} {name}.</p>
                        <p className="text-secondary-text mt-6">Can’t find your answer? Visit the <Link className="text-primary-logoColor hover:text-primary-100 font-medium" href="/help">Help Center</Link>.</p>
                    </div>
                    <div className="md:col-span-3">
                        <Accordion type="single" collapsible>
                            {content.faqs.map((faq, index) => <AccordionItem key={faq.question} value={`faq-${index}`}
                                className="my-0 rounded-none border-none bg-transparent px-0">
                                <AccordionTrigger className="items-start gap-4 text-base hover:no-underline" iconClassName="shrink-0 translate-y-0.5 text-secondary-text">{faq.question}</AccordionTrigger>
                                <AccordionContent forceMount className="group/answer">
                                    <div className="invisible grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity,visibility] duration-300 ease-in-out group-data-[state=open]/answer:visible group-data-[state=open]/answer:grid-rows-[1fr] group-data-[state=open]/answer:opacity-100 motion-reduce:transition-none">
                                        <div className="min-h-0 overflow-hidden"><p className="pb-4 pr-8 text-secondary-text">{faq.answer}</p></div>
                                    </div>
                                </AccordionContent>
                            </AccordionItem>)}
                        </Accordion>
                    </div>
                </div>
            </div>
        </section>
        <section className="relative" aria-labelledby="closing-heading">
            <div className="relative mx-auto w-full max-w-356 px-4 md:px-8">
                <div className="relative overflow-hidden px-0 py-16 md:px-32 md:py-24">
                    <div className="relative text-center">
                        <NetworkIcon name={name} logo={network.logo} size={48} className="mb-6 rounded-lg" />
                        <h2 id="closing-heading" className="text-balance text-4xl font-semibold tracking-tight md:text-5xl">{available ? `Bridge ${direction} ${name}` : 'Explore another network'}</h2>
                        <p className="text-secondary-text mb-6 mt-4 text-balance">{available ? 'Choose your tokens, review the fees, and start your transfer.' : `Transfers involving ${name} are currently unavailable.`}</p>
                        <a className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl bg-primary-500 px-3 py-2 text-base font-medium text-primary-buttonTextColor transition-[filter] duration-200 hover:brightness-125" href={available ? '#transfer-widget' : '/networks'}>
                            {available ? <>Back to bridge <ArrowUp size={18} aria-hidden="true" /></> : <>Browse networks <ArrowRight size={18} aria-hidden="true" /></>}
                        </a>
                    </div>
                </div>
            </div>
        </section>
    </main>
}
