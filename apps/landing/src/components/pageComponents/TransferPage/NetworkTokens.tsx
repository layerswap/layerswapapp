import { useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { NetworkPage } from '@/lib/networkSeo/catalogue'
import AppSearch from './AppSearch'
import { TokenRow } from './AppIllustrations'
import { LogoStack } from './NetworkIcon'

const firstShown = 8
const moreShown = 32

export default function NetworkTokens({ name, logo, tokens, onSelect }: {
    name: string; logo: string | null; tokens: NetworkPage['tokens']; onSelect: (token: NetworkPage['tokens'][number]) => void
}) {
    const [shown, setShown] = useState(firstShown)
    const [search, setSearch] = useState('')
    const heading = useRef<HTMLHeadingElement>(null)
    const bridgeable = tokens.filter(token => token.canSend || token.canReceive)
    const [first, second] = bridgeable.map(token => token.symbol)
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const matches = bridgeable.filter(token => terms.every(term => `${token.symbol} ${token.label}`.toLowerCase().includes(term)))
    const visible = new Set(matches.slice(0, shown).map(token => token.symbol))
    const hiddenTokens = matches.slice(shown)
    const searchable = bridgeable.length > 8
    function showLess() {
        setShown(firstShown)
        heading.current?.focus({ preventScroll: true })
        heading.current?.closest('section')?.scrollIntoView()
    }
    return <section id="tokens" className="scroll-mt-14 py-16 md:py-32" aria-labelledby="network-tokens-heading">
        <div className="mx-auto w-full max-w-356 px-4 md:px-8">
            <div className="flex items-end justify-between gap-6 max-md:flex-col max-md:items-stretch">
                <div className="max-w-xl">
                    <h2 id="network-tokens-heading" ref={heading} tabIndex={-1} className="text-secondary-text outline-none text-balance text-4xl font-semibold tracking-tight">
                        Bridge <strong className="text-primary-text font-semibold">{bridgeable.length} {bridgeable.length === 1 ? 'token' : 'tokens'}</strong> on {name}
                    </h2>
                    <p className="text-secondary-text mt-4 text-balance text-lg">{bridgeable.length > 2
                        ? `Including ${first}, ${second}, and more. Pick your token in the bridge to check its route and fees.`
                        : 'Pick your token in the bridge to check its route and fees.'}</p>
                </div>
                {searchable ? <AppSearch value={search} onChange={setSearch} label="Search tokens" controls="network-tokens-list"
                    className="shrink-0 md:w-72 lg:w-96" /> : null}
            </div>
            {bridgeable.length ? <>
                <ul id="network-tokens-list" className={`mt-12 ${searchable ? 'max-md:mt-2' : ''} ${matches.length ? 'grid' : 'hidden'} gap-2 sm:grid-cols-2 lg:grid-cols-4`}>
                    {bridgeable.map(token => <li key={token.symbol} title={`${token.label}${token.contract ? `: ${token.contract}` : ''}`}
                        className={visible.has(token.symbol) ? '' : 'hidden'}>
                        <a href="#transfer-widget" onClick={event => { event.preventDefault(); onSelect(token) }} className="block rounded-[14px] bg-secondary-500 transition-colors hover:bg-secondary-400">
                            <TokenRow name={name} logo={logo} symbol={token.symbol} tokenLogo={token.logo} />
                        </a>
                    </li>)}
                </ul>
                {matches.length ? null : <p className="text-secondary-text mt-12">No tokens found. Try another token name.</p>}
                {hiddenTokens.length || shown > firstShown ? <div className="mt-8 flex justify-center gap-6 max-sm:-mx-2 max-sm:flex-wrap max-sm:gap-0">
                    {hiddenTokens.length ? <button type="button" onClick={() => setShown(shown + moreShown)} aria-controls="network-tokens-list" className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-secondary-text transition-colors hover:text-primary-text">
                        <LogoStack items={hiddenTokens.slice(0, 2).map(token => ({ name: token.symbol, logo: token.logo }))} total={hiddenTokens.length} />
                        <span className="sr-only">{hiddenTokens.length}</span>
                        more tokens <ChevronDown className="size-4" aria-hidden="true" />
                    </button> : null}
                    {shown > firstShown ? <button type="button" onClick={showLess} aria-controls="network-tokens-list" className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-secondary-text transition-colors hover:text-primary-text">
                        Show less <ChevronDown className="size-4 rotate-180" aria-hidden="true" />
                    </button> : null}
                </div> : null}
            </> : <p className="text-secondary-text mt-12">No tokens can be bridged to or from {name} right now. Check back before sending funds.</p>}
        </div>
    </section>
}
