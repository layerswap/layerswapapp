import Link from 'next/link'
import { useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { ArrowUp, ChevronRight } from 'lucide-react'
import type { NetworkSummary } from '@/lib/networkSeo/catalogue'
import { listWithMore, routeKey, type BridgeRoute, type NetworkRoutes as Routes } from '@/lib/networkSeo/routes'
import NetworkIcon, { LogoStack } from './NetworkIcon'
import useLogoColor from './useLogoColor'

function RouteCard({ route, peer, onlyToken, onSelect }: { route: BridgeRoute; peer: BridgeRoute['from']; onlyToken: string | null; onSelect: () => void }) {
    const { from, to } = route
    const color = useLogoColor(peer.logo)
    const more = route.tokenCount - route.tokens.length
    const tokenList = listWithMore(route.tokens.map(token => token.symbol), more, 'token')
    const summary = peer === to
        ? `Send ${onlyToken ?? 'crypto'} from ${from.name} and get ${tokenList} on ${to.name}.`
        : `Send ${tokenList} from ${from.name} ${onlyToken ? `and get ${onlyToken} on` : 'to'} ${to.name}.`
    const title = (endpoint: BridgeRoute['from']) => endpoint === peer
        ? <Link href={`/transfer/${endpoint.slug}`} prefetch={false} className="text-primary-text relative z-10 transition-colors duration-200 hover:underline" style={color ? { color } : undefined}>{endpoint.name}</Link>
        : endpoint.name
    return <li className="ring-primary-text/6.5 bg-secondary-500 group relative row-span-3 grid grid-rows-subgrid gap-8 rounded-[14px] p-6 shadow ring-1 max-sm:nth-[n+4]:hidden lg:p-8">
        <div className="flex items-center justify-between gap-4">
            <NetworkIcon name={peer.name} logo={peer.logo} size={48} className="rounded-lg bg-secondary-700" />
            <div className="text-secondary-text flex items-center gap-2 text-sm font-medium">
                <span className="flex -space-x-1">
                    {route.tokens.map(token => <NetworkIcon key={token.symbol} name={token.symbol} logo={token.logo} size={24} className="rounded-full bg-secondary-400 ring-secondary-500 ring-2" />)}
                </span>
                <span className="sr-only">{summary}</span>
                {more > 0 ? <span aria-hidden="true">+{more} {more === 1 ? 'token' : 'tokens'}</span> : null}
            </div>
        </div>
        <h4 className="text-secondary-text text-balance text-xl font-semibold">
            {title(from)} to {title(to)}
        </h4>
        <a href="#transfer-widget" onClick={event => { event.preventDefault(); onSelect() }} aria-label={`Bridge ${from.name} to ${to.name}`}
            className="text-secondary-text group-hover:text-primary-text flex items-center text-sm font-medium transition-colors duration-200 before:absolute before:inset-0">
            Bridge<ChevronRight className="ml-2 size-3 translate-y-px duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </a>
    </li>
}

function MoreNetworks({ networks, count, className, onClick }: {
    networks: Pick<BridgeRoute['from'], 'name' | 'logo'>[]; count: number; className: string; onClick: () => void
}) {
    return <a href="#transfer-widget" onClick={event => { event.preventDefault(); onClick() }} className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-secondary-text transition-colors hover:text-primary-text -mr-2 ${className}`}
        aria-label={`${count} more ${count === 1 ? 'network' : 'networks'}`}>
        <LogoStack items={networks} total={count} />
        more {count === 1 ? 'network' : 'networks'} <ArrowUp className="size-4" aria-hidden="true" />
    </a>
}

export default function NetworkRoutes({ name, tokens, routes, topRoutes, onSelect, onMore }: {
    name: string; tokens: NetworkSummary['tokens']; routes: Routes; topRoutes: { slug: string; name: string }[]; onSelect: (route: BridgeRoute, direction: 'to' | 'from') => void; onMore: (direction: 'to' | 'from') => void
}) {
    const [direction, setDirection] = useState(routes.groups[0]?.direction)
    if (!routes.groups.length) return null
    return <section id="routes" className="scroll-mt-14 py-16 md:py-32" aria-labelledby="network-routes-heading">
        <div className="mx-auto w-full max-w-356 px-4 md:px-8">
            <div className="max-w-xl">
                <h2 id="network-routes-heading" className="text-secondary-text text-balance text-4xl font-semibold tracking-tight">Find your <strong className="text-primary-text font-semibold">{name}</strong> route</h2>
                <p className="text-secondary-text mt-4 text-balance text-lg">Choose an example to get started. Check your amount, fees, and live availability in the bridge.</p>
            </div>
            <Tabs.Root value={direction} onValueChange={value => setDirection(value as typeof direction)}>
                <div className="my-12 flex border-b border-white/7 max-md:-mx-4">
                    <Tabs.List aria-label={`${name} routes`} className="-ml-0.5 flex snap-x snap-mandatory overflow-x-auto py-3 max-md:px-4">
                        {routes.groups.map(group => <Tabs.Trigger key={group.direction} value={group.direction}
                            className="text-secondary-text group snap-center px-1 disabled:pointer-events-none disabled:opacity-50">
                            <span className={`flex w-fit items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${group.direction === direction
                                ? 'bg-secondary-500 ring-white/7 text-primary-text shadow-black/6.5 shadow-sm ring-1'
                                : 'hover:text-primary-text group-hover:bg-primary-text/5'}`}>
                                {group.direction === 'to' ? `To ${name}` : `From ${name}`}
                            </span>
                        </Tabs.Trigger>)}
                    </Tabs.List>
                </div>
                {routes.groups.map(group => {
                    const peer = (route: BridgeRoute) => group.direction === 'to' ? route.from : route.to
                    const local = tokens[group.direction]
                    const phoneMore = group.total - Math.min(group.routes.length, 3)
                    const desktopMore = group.total - group.routes.length
                    return <Tabs.Content key={group.direction} value={group.direction} forceMount tabIndex={-1}
                        className="outline-none data-[state=inactive]:hidden">
                        {group.routes.length ? <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {group.routes.map(route => <RouteCard key={routeKey(route)} route={route} peer={peer(route)} onlyToken={local.count === 1 ? local.tokens[0].symbol : null}
                                onSelect={() => onSelect(route, group.direction)} />)}
                        </ul> : null}
                        {group.total ? null : <p className="text-secondary-text">No routes were available at the last check. Use the bridge to check current routes.</p>}
                        {phoneMore > 0 ? <div className="mt-6 flex justify-end">
                            <MoreNetworks className="sm:hidden" count={phoneMore} networks={[...group.routes.slice(3).map(peer), ...group.next]}
                                onClick={() => onMore(group.direction)} />
                            {desktopMore > 0 ? <MoreNetworks className="max-sm:hidden" count={desktopMore} networks={group.next}
                                onClick={() => onMore(group.direction)} /> : null}
                        </div> : null}
                    </Tabs.Content>
                })}
            </Tabs.Root>
            {topRoutes.length ? <ul className="mt-12 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium">
                {topRoutes.map(route => <li key={route.slug}>
                    <Link href={`/transfer/${route.slug}`} prefetch={false} className="text-secondary-text hover:text-primary-text transition-colors">{route.name}</Link>
                </li>)}
            </ul> : null}
        </div>
    </section>
}
