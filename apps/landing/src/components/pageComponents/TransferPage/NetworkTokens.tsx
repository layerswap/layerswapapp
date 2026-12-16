import { useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { NetworkPage } from '@/lib/networkSeo/catalogue'
import { AppSearch, TokenRow } from './appUi'
import { LogoStack } from './NetworkIcon'
import { moreButton, pageContainer } from './quartz'

// How many tokens show first and how many "Show more" adds: whole rows of the one column on phones, two on tablets
// and four on desktops. CSS hides the rest at each size, so that the server HTML is right for all of them.
// hide is for an element that does not show at that size, and only for one that shows at no other.
const steps = [
    { first: 3, more: 6, hide: 'max-sm:hidden', only: 'sm:hidden' },
    { first: 6, more: 12, hide: 'sm:max-lg:hidden', only: 'max-sm:hidden lg:hidden' },
    { first: 8, more: 32, hide: 'lg:hidden', only: 'max-lg:hidden' },
]

// The tokens that can be bridged to or from the network, as separate tiles: each is the Layerswap app's token
// picker row (token logo, symbol, network) on the app's rounded secondary-500 row background. With more than
// eight, the app picker's search sits to the right of the heading. The "more tokens" button under the
// tiles has the logos of the next ones and how many are left, and "Show less" next to it goes back to the first ones. The heading follows the page's other section headings. All tokens are in the server HTML;
// the ones not shown are hidden.
export default function NetworkTokens({ name, logo, tokens }: { name: string; logo: string | null; tokens: NetworkPage['tokens'] }) {
    const [presses, setPresses] = useState(0)
    const [search, setSearch] = useState('')
    const heading = useRef<HTMLHeadingElement>(null)
    const priority = new Map([['ETH', 0], ['USDC', 1], ['USDT', 2]])
    const bridgeable = tokens.filter(token => token.canSend || token.canReceive)
        .sort((a, b) => (priority.get(a.symbol) ?? 3) - (priority.get(b.symbol) ?? 3))
    const [first, second] = bridgeable.map(token => token.symbol)
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const matches = bridgeable.filter(token => terms.every(term => `${token.symbol} ${token.label}`.toLowerCase().includes(term)))
    const position = new Map(matches.map((token, index) => [token.symbol, index]))
    // The classes that hide an element at the sizes whose number of tokens shown, or shown at first, passes the test.
    const shownAt = (step: typeof steps[number]) => step.first + step.more * presses
    const hideWhere = (test: (shown: number, first: number) => boolean) => {
        const sizes = steps.filter(step => test(shownAt(step), step.first))
        return sizes.length === steps.length ? 'hidden' : sizes.map(step => step.hide).join(' ')
    }
    const searchable = bridgeable.length > 8
    function showLess() {
        setPresses(0)
        // The button goes away and the list gets shorter, so go back to the top of the section.
        heading.current?.focus({ preventScroll: true })
        heading.current?.closest('section')?.scrollIntoView()
    }
    return <section id="tokens" className="bg-background scroll-mt-14 py-16 md:py-32" aria-labelledby="network-tokens-heading">
        <div className={pageContainer}>
            <div className="flex items-end justify-between gap-6 max-md:flex-col max-md:items-stretch">
                <div className="max-w-xl">
                    <h2 id="network-tokens-heading" ref={heading} tabIndex={-1} className="text-muted-foreground outline-none! text-balance text-4xl font-semibold tracking-tight">
                        Bridge <strong className="text-foreground font-semibold">{bridgeable.length} {bridgeable.length === 1 ? 'token' : 'tokens'}</strong> on {name}
                    </h2>
                    <p className="text-muted-foreground mt-4 text-balance text-lg">{bridgeable.length > 2
                        ? `Including ${first}, ${second}, and more. Pick your token in the bridge to check its route and fees.`
                        : 'Pick your token in the bridge to check its route and fees.'}</p>
                </div>
                {searchable ? <AppSearch value={search} onChange={setSearch} label="Search tokens" controls="network-tokens-list"
                    className="shrink-0 md:w-72 lg:w-96" /> : null}
            </div>
            {bridgeable.length ? <>
                <ul id="network-tokens-list" className={`mt-12 ${searchable ? 'max-md:mt-2' : ''} ${matches.length ? 'grid' : 'hidden'} gap-2 sm:grid-cols-2 lg:grid-cols-4`}>
                    {bridgeable.map(token => <li key={token.symbol} title={`${token.label}${token.contract ? `: ${token.contract}` : ''}`}
                        className={`${hideWhere(shown => (position.get(token.symbol) ?? Infinity) >= shown)} rounded-xl bg-secondary-500`}>
                        <TokenRow name={name} logo={logo} symbol={token.symbol} tokenLogo={token.logo} />
                    </li>)}
                </ul>
                {matches.length ? null : <p className="text-muted-foreground mt-12">No tokens found. Try another token name.</p>}
                {/* Hidden at the sizes where the first tokens are all of them; "Show more" goes once none are left. */}
                {matches.length ? <div className={`mt-8 flex justify-center gap-6 max-sm:-mx-2 max-sm:flex-wrap max-sm:gap-0 ${hideWhere((_, first) => matches.length <= first)}`}>
                    <button type="button" onClick={() => setPresses(presses + 1)} aria-controls="network-tokens-list"
                        className={`${moreButton} ${hideWhere(shown => matches.length <= shown)}`}>
                        {steps.map(step => {
                            const left = matches.slice(shownAt(step))
                            return <span key={step.first} className={step.only}>
                                <LogoStack items={left.slice(0, 2).map(token => ({ name: token.symbol, logo: token.logo }))} total={left.length} />
                                <span className="sr-only">{left.length}</span>
                            </span>
                        })}
                        more tokens <ChevronDown className="size-4" aria-hidden="true" />
                    </button>
                    {presses ? <button type="button" onClick={showLess} aria-controls="network-tokens-list" className={moreButton}>
                        Show less <ChevronDown className="size-4 rotate-180" aria-hidden="true" />
                    </button> : null}
                </div> : null}
            </> : <p className="text-muted-foreground mt-12">No tokens can be bridged to or from {name} right now. Check back before sending funds.</p>}
        </div>
    </section>
}
