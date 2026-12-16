import { useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { ArrowUp, ChevronRight } from 'lucide-react'
import { routeKey, type BridgeRoute, type NetworkRoutes as Routes } from '@/lib/networkSeo/routes'
import NetworkIcon, { LogoStack, TokenIcon } from './NetworkIcon'
import { moreButton, pageContainer } from './quartz'
import useLogoColor from './useLogoColor'

// One example route as a story card of Tailark's customers page (Libre customers-one): a logo, the title, and a link.
// The card is about the other network, since the tab already names this page's one, so that is the logo and the part of
// the title that stands out, in that network's own colour read from its logo; the tokens it can bridge are on the right,
// as in the app's network list: round logos that overlap, and how many more there are. The whole card goes up to the bridge and chooses the route of its first token there. Phones show the first three.
function RouteCard({ route, peer, onSelect }: { route: BridgeRoute; peer: BridgeRoute['from']; onSelect: () => void }) {
    const { from, to } = route
    const color = useLogoColor(peer.logo)
    const more = route.tokenCount - route.tokens.length
    const title = (endpoint: BridgeRoute['from']) => endpoint === peer
        ? <span className="text-foreground transition-colors duration-200" style={color ? { color } : undefined}>{endpoint.name}</span>
        : endpoint.name
    return <li className="ring-foreground/6.5 bg-card text-card-foreground group relative row-span-3 grid grid-rows-subgrid gap-8 rounded-xl p-6 shadow ring-1 max-sm:nth-[n+4]:hidden lg:p-8">
        <div className="flex items-center justify-between gap-4">
            {/* Some logo files are circles; the page colour behind them keeps every logo square. */}
            <NetworkIcon name={peer.name} logo={peer.logo} size={48} className="bg-background" />
            <div className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
                <span className="flex -space-x-1">
                    {route.tokens.map(token => <TokenIcon key={token.symbol} name={token.symbol} logo={token.logo} size={24} className="bg-secondary-400 ring-card ring-2" />)}
                </span>
                <span className="sr-only">Tokens: {route.tokens.map(token => token.symbol).join(', ')}</span>
                {more > 0 ? <span>+{more}<span className="sr-only"> more</span></span> : null}
            </div>
        </div>
        <h4 className="text-muted-foreground text-balance text-xl font-semibold">
            <a className="before:absolute before:inset-0" href="#transfer-widget" onClick={event => { event.preventDefault(); onSelect() }}>
                {title(from)} to {title(to)}
            </a>
        </h4>
        <span aria-hidden="true" className="text-muted-foreground group-hover:text-foreground flex items-center text-sm font-medium transition-colors duration-200">
            Bridge<ChevronRight className="ml-2 size-3 translate-y-px duration-200 group-hover:translate-x-0.5" />
        </span>
    </li>
}

// The networks past the shown examples: the logos of the next ones and how many there are. It goes up to the widget and
// opens its token picker.
function MoreNetworks({ networks, count, className, onClick }: {
    networks: Pick<BridgeRoute['from'], 'name' | 'logo'>[]; count: number; className: string; onClick: () => void
}) {
    return <a href="#transfer-widget" onClick={event => { event.preventDefault(); onClick() }} className={`${moreButton} -mr-2 ${className}`}
        aria-label={`${count} more ${count === 1 ? 'network' : 'networks'}`}>
        <LogoStack items={networks} total={count} />
        more {count === 1 ? 'network' : 'networks'} <ArrowUp className="size-4" aria-hidden="true" />
    </a>
}

export default function NetworkRoutes({ name, routes, onSelect, onMore }: {
    name: string; routes: Routes; onSelect: (route: BridgeRoute, direction: 'to' | 'from') => void; onMore: (direction: 'to' | 'from') => void
}) {
    const [direction, setDirection] = useState(routes.groups[0]?.direction)
    if (!routes.groups.length) return null
    return <section id="routes" className="bg-background scroll-mt-14 py-16 md:py-32" aria-labelledby="network-routes-heading">
        <div className={pageContainer}>
            <div className="max-w-xl">
                <h2 id="network-routes-heading" className="text-muted-foreground text-balance text-4xl font-semibold tracking-tight">Find your <strong className="text-foreground font-semibold">{name}</strong> route</h2>
                <p className="text-muted-foreground mt-4 text-balance text-lg">Choose an example to get started. Check your amount, fees, and live availability in the bridge.</p>
            </div>
            <Tabs.Root value={direction} onValueChange={value => setDirection(value as typeof direction)}>
                {/* Tailark blog-blocks-1's category tabs: pills on a strip with a line under it, 48px above
                    and below. The line and the selected pill's ring are Tailark's border, 7% white. The selected
                    pill is a card with white text, in the same weight so no tab changes size. */}
                <div className="my-12 flex border-b border-white/7 max-md:-mx-5">
                    <Tabs.List aria-label={`${name} routes`} className="-ml-0.5 flex snap-x snap-mandatory overflow-x-auto py-3 max-md:px-5">
                        {routes.groups.map(group => <Tabs.Trigger key={group.direction} value={group.direction}
                            className="text-muted-foreground group snap-center px-1 disabled:pointer-events-none disabled:opacity-50">
                            <span className={`flex w-fit items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${group.direction === direction
                                ? 'bg-card ring-white/7 text-primary-text shadow-black/6.5 shadow-sm ring-1'
                                : 'hover:text-foreground group-hover:bg-foreground/5'}`}>
                                {group.direction === 'to' ? `To ${name}` : `From ${name}`}
                            </span>
                        </Tabs.Trigger>)}
                    </Tabs.List>
                </div>
                {/* Every direction's routes are in the server HTML; the unselected one is hidden. */}
                {routes.groups.map(group => {
                    const peer = (route: BridgeRoute) => group.direction === 'to' ? route.from : route.to
                    return <Tabs.Content key={group.direction} value={group.direction} forceMount tabIndex={-1}
                        className="outline-none data-[state=inactive]:hidden">
                        {group.routes.length ? <>
                            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {group.routes.map(route => <RouteCard key={routeKey(route)} route={route} peer={peer(route)}
                                    onSelect={() => onSelect(route, group.direction)} />)}
                            </ul>
                            {/* Phones show three examples and other screens six. */}
                            {group.total > 3 ? <div className="mt-6 flex justify-end">
                                <MoreNetworks className="sm:hidden" count={group.total - 3} networks={[...group.routes.slice(3).map(peer), ...group.next]}
                                    onClick={() => onMore(group.direction)} />
                                {group.total > 6 ? <MoreNetworks className="max-sm:hidden" count={group.total - 6} networks={group.next}
                                    onClick={() => onMore(group.direction)} /> : null}
                            </div> : null}
                        </> : <p className="text-muted-foreground">No routes were available at the last check. Use the bridge to check current routes.</p>}
                    </Tabs.Content>
                })}
            </Tabs.Root>
        </div>
    </section>
}
