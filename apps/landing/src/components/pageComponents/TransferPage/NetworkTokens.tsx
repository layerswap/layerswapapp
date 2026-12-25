import { useRef, useState } from 'react'
import useSWR from 'swr/immutable'
import { ChevronDown } from 'lucide-react'
import { firstShown, moreShown, type PageToken, type TokenGroup } from '@/lib/networkSeo/catalogue'
import AppSearch from './AppSearch'
import { TokenRow } from './AppIllustrations'
import { LogoStack } from './NetworkIcon'

async function loadTokens(url: string): Promise<PageToken[]> {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Network tokens request failed: ${response.status}`)
    return response.json()
}

export default function NetworkTokens({ slug, name, logo, tokens, onSelect }: {
    slug: string; name: string; logo: string | null; tokens: TokenGroup; onSelect: (token: PageToken) => void
}) {
    const [shown, setShown] = useState(firstShown)
    const [search, setSearch] = useState('')
    const heading = useRef<HTMLHeadingElement>(null)
    const { count } = tokens
    const [first, second] = tokens.tokens.map(token => token.symbol)
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const needsAll = count > tokens.tokens.length && (terms.length > 0 || shown > firstShown)
    const { data: loaded, error } = useSWR(needsAll ? `/api/network-tokens/${slug}` : null, loadTokens, { keepPreviousData: true })
    const complete = Boolean(loaded) || count === tokens.tokens.length
    const bridgeable = loaded ?? tokens.tokens
    const matches = bridgeable.filter(token => terms.every(term => `${token.symbol} ${token.label}`.toLowerCase().includes(term)))
    const visible = new Set(matches.slice(0, shown).map(token => token.symbol))
    const listed = bridgeable.filter((token, index) => index < tokens.tokens.length || visible.has(token.symbol))
    const hiddenCount = (complete || terms.length ? matches.length : count) - visible.size
    const waiting = !complete && (terms.length > 0 || visible.size < shown)
    const searchable = count > firstShown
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
                        Bridge <strong className="text-primary-text font-semibold">{count} {count === 1 ? 'token' : 'tokens'}</strong> on {name}
                    </h2>
                    <p className="text-secondary-text mt-4 text-balance text-lg">{count > 2
                        ? `Including ${first}, ${second}, and more. Pick your token in the bridge to check its route and fees.`
                        : 'Pick your token in the bridge to check its route and fees.'}</p>
                </div>
                {searchable ? <AppSearch value={search} onChange={setSearch} label="Search tokens" controls="network-tokens-list"
                    className="shrink-0 md:w-72 lg:w-96" /> : null}
            </div>
            {count ? <>
                <ul id="network-tokens-list" className={`mt-12 ${searchable ? 'max-md:mt-2' : ''} ${matches.length ? 'grid' : 'hidden'} gap-2 sm:grid-cols-2 lg:grid-cols-4`}>
                    {listed.map(token => <li key={token.symbol} title={`${token.label}${token.contract ? `: ${token.contract}` : ''}`}
                        className={visible.has(token.symbol) ? '' : 'hidden'}>
                        <a href="#transfer-widget" onClick={event => { event.preventDefault(); onSelect(token) }} className="block rounded-[14px] bg-secondary-500 hover:bg-secondary-400">
                            <TokenRow name={name} logo={logo} symbol={token.symbol} tokenLogo={token.logo} />
                        </a>
                    </li>)}
                </ul>
                {waiting ? <p role="status" className="text-secondary-text mt-12">{error ? 'The full token list couldn’t be loaded. Find your token in the bridge.' : 'Loading tokens…'}</p>
                    : matches.length ? null : <p className="text-secondary-text mt-12">No tokens found. Try another token name.</p>}
                {hiddenCount || shown > firstShown ? <div className="mt-8 flex justify-center gap-6 max-sm:-mx-2 max-sm:flex-wrap max-sm:gap-0">
                    {hiddenCount ? <button type="button" onClick={() => setShown(shown + moreShown)} aria-controls="network-tokens-list" className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-secondary-text transition-colors hover:text-primary-text">
                        <LogoStack items={matches.slice(shown, shown + 2).map(token => ({ name: token.symbol, logo: token.logo }))} total={hiddenCount} />
                        <span className="sr-only">{hiddenCount}</span>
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
