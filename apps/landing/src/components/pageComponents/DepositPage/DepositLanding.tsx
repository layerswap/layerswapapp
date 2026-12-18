import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { Lock, Gauge, Boxes, Fingerprint, Palette, TrendingUp } from 'lucide-react'
import LayerswapLogo from '../LayerswapLogo'
import HeroMagentaGraphic from '../HeroMagentaGraphic'
import DepositWidget from './DepositWidget'
import IntegrationContactLinks from '../IntegrationContactLinks'

// The live demo's real destination — Armath Labs' public Solana wallet.
const ARMATH_ADDRESS = '4bXib524TgeTs5qQ9nUr5JCyxVNTEaNMqCuwbUvR54FQ'
const ARMATH_SOLSCAN = `https://solscan.io/account/${ARMATH_ADDRESS}`
const ARMATH_SITE = 'https://armath.am'
const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

// The deposit widget's height changes as the user steps through the flow
// (~350px–675px across states), which would otherwise reflow the whole demo
// section. Reserve a fixed frame sized to its tallest state (+ card padding)
// and center the card inside it, so the section height stays constant.
const WIDGET_FRAME_HEIGHT = 700

// Sources shown feeding into the orchestration diagram. Hyperliquid/Polymarket
// are highlighted as the ones competitors can't offer.
const SOURCE_CHIPS = ['Ethereum', 'Base', 'Arbitrum', 'Solana', 'Binance', 'Coinbase', 'Hyperliquid', 'Polymarket']
const HIGHLIGHT_SOURCES = ['Hyperliquid', 'Polymarket']

const DepositLanding = () => {
    const main = useRef<HTMLElement>(null)

    useEffect(() => {
        if (!main.current || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return
        }

        // Only stage sections that are still below the fold. The server HTML stays readable without JS.
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting && entry.boundingClientRect.top > 0) {
                    entry.target.setAttribute('data-deposit-reveal', 'pending')
                } else {
                    entry.target.setAttribute('data-deposit-reveal', 'visible')
                    observer.unobserve(entry.target)
                }
            }
        })
        main.current.querySelectorAll('[data-deposit-reveal]').forEach(section => observer.observe(section))
        return () => observer.disconnect()
    }, [])

    return (
        <main ref={main} className="relative isolate overflow-hidden">
            <Hero />
            <WhatItIs />
            <LiveDemo />
            <UnderTheHood />
            <CallToAction />
        </main>
    )
}

/* ───────────────────────── 1 · Hero ───────────────────────── */

const Hero = () => (
    <section className="relative">
        <div className="mx-auto w-full max-w-6xl px-6 pt-16 pb-20 lg:px-8 lg:pt-24 lg:pb-28">
            <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-12">
                <div className="text-center lg:text-left">
                    <h1 className="hero-rise [--rise-delay:100ms] text-4xl font-bold tracking-tight text-white sm:text-6xl">
                        Let users deposit{' '}
                        <span className="text-primary">from anywhere</span>
                    </h1>

                    <p className="hero-rise [--rise-delay:200ms] mx-auto mt-6 max-w-lg text-lg leading-8 text-secondary-text lg:mx-0">
                        One component. Users fund from any chain, exchange, or even their Hyperliquid and
                        Polymarket balances — one signature, no gas — straight to the address you set.
                    </p>

                    <div className="hero-rise [--rise-delay:300ms] mt-9 flex items-center justify-center gap-x-4 lg:justify-start">
                        <IntegrationContactLinks className="justify-center lg:justify-start" />
                    </div>
                </div>

                <div className="flex w-full justify-center lg:justify-end">
                    <HeroMagentaGraphic />
                </div>
            </div>
        </div>
    </section>
)

/* ───────────────────────── 2 · What it is ───────────────────────── */

const FEATURES = [
    {
        n: '01',
        kicker: 'Sources',
        icon: Boxes,
        title: 'Wallet, exchange, or app balance',
        body: 'Fund from 60+ chains, the major exchanges, and balances sitting on Hyperliquid or Polymarket. Your users pick the source — you integrate none of them.',
    },
    {
        n: '02',
        kicker: 'Gasless',
        icon: Fingerprint,
        title: 'One signature, no gas',
        body: 'The user signs once. No native token to top up first, no second prompt to confirm — Layerswap covers the gas underneath.',
    },
    {
        n: '03',
        kicker: 'No mistakes',
        icon: Lock,
        title: 'No addresses, no wrong networks',
        body: 'Users deposit directly — no addresses to copy, no chain to pick. The destination is locked to yours, so there’s nothing they can get wrong.',
    },
    {
        n: '04',
        kicker: 'Speed',
        icon: Gauge,
        title: 'Settles in seconds',
        body: 'Most deposits land in under a minute, and the widget shows the exact ETA up front — so users aren’t left wondering if it went through.',
    },
    {
        n: '05',
        kicker: 'Your brand',
        icon: Palette,
        title: 'Looks like your app, not ours',
        body: 'Plenty of customization to make it look like part of your product, not a third-party box. Drop it inline on a page, or behind a button that opens a dialog.',
    },
    {
        n: '06',
        kicker: 'Conversion',
        icon: TrendingUp,
        title: 'Fewer steps, fewer drop-offs',
        body: 'Every extra hop loses a user. One flow, one signature, done — so more of the deposits people start actually finish.',
    },
]

const WhatItIs = () => (
    <section className="border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
            <div data-deposit-reveal className="max-w-2xl">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-secondary-text">
                    What it is
                </p>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    Fund from anywhere your users hold money.
                </h2>
                <p className="mt-5 text-lg leading-8 text-secondary-text">
                    A wallet, an exchange, a Hyperliquid or Polymarket balance — wherever the money
                    already is, they fund from it in one signature. No gas to top up, no addresses to
                    paste, no wrong-network mistakes. It lands on the network and address you set.
                </p>
            </div>

            <div className="mt-14 grid grid-cols-1 gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map((f, i) => (
                    <div key={f.n} data-deposit-reveal style={{ transitionDelay: `${i * 50}ms` }}>
                        <div className="flex items-center gap-3">
                            <span className="font-mono text-xs text-secondary-text">{f.n}</span>
                            <span className="h-px flex-1 bg-white/10" />
                            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-text">
                                {f.kicker}
                            </span>
                        </div>
                        <div className="mt-6 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                            <f.icon className="h-5 w-5" />
                        </div>
                        <h3 className="mt-4 text-lg font-semibold text-white">{f.title}</h3>
                        <p className="mt-2 text-sm leading-6 text-secondary-text">{f.body}</p>
                    </div>
                ))}
            </div>
        </div>
    </section>
)

/* ───────────────────────── 3 · Live demo ───────────────────────── */

const LiveDemo = () => (
    <section id="demo" className="my-16 scroll-mt-24 border-y border-white/10 lg:my-24">
        <div className="grid lg:grid-cols-2">
            {/* Left — the pitch, on the dark site background */}
            <div className="flex items-center justify-center px-6 py-16 sm:py-20 lg:px-12 lg:py-28 xl:px-16">
                <div data-deposit-reveal className="w-full max-w-xl">
                    <div className="flex items-center gap-2.5">
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/70" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                        </span>
                        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-secondary-text">
                            Live demo
                        </p>
                    </div>
                    <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                        Try it.
                    </h2>
                    <p className="mt-5 text-lg leading-8 text-secondary-text">
                        This is the widget, not a screenshot. It deposits USDC to{' '}
                        <Link
                            href={ARMATH_SITE}
                            target="_blank"
                            className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                        >
                            Armath Labs
                        </Link>{' '}
                        — a network of free engineering labs teaching 16,000+ kids across Armenia to build
                        with code and hardware. Fund from any chain; it settles on Solana, straight to their
                        wallet at{' '}
                        <Link
                            href={ARMATH_SOLSCAN}
                            target="_blank"
                            className="whitespace-nowrap font-mono text-base text-primary-text underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-white/60"
                        >
                            {shortAddress(ARMATH_ADDRESS)}
                        </Link>
                        .
                    </p>
                </div>
            </div>

            {/* Right — the live widget, on the magenta belt */}
            <div
                className="relative flex min-w-0 items-center justify-center border-t border-white/10 bg-cover bg-center px-6 py-16 sm:py-20 lg:border-t-0 lg:border-l lg:px-12 lg:py-28 xl:px-16"
                style={{ backgroundImage: "url('/images/secondary-bg.png')" }}
            >
                <div
                    data-deposit-reveal
                    className="flex min-w-0 w-full max-w-[420px] items-center justify-center"
                    style={{ height: WIDGET_FRAME_HEIGHT, transitionDelay: '100ms' }}
                >
                    <div className="min-w-0 w-full rounded-[28px] bg-secondary-900 p-2.5 shadow-2xl shadow-black/40">
                        <DepositWidget mode="inline" title="Deposit" />
                    </div>
                </div>
            </div>
        </div>
    </section>
)

/* ───────────────────────── 4 · Under the hood ───────────────────────── */

const UnderTheHood = () => (
    <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
            <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
                <div data-deposit-reveal>
                    <p className="font-mono text-[11px] font-medium uppercase tracking-[0.25em] text-secondary-text">
                        Why us?
                    </p>
                    <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                        We own the stack.
                    </h2>
                    <p className="mt-5 text-lg leading-8 text-secondary-text">
                        Other deposit tools are a thin layer over someone else’s router — an aggregator, a
                        third party. We run the bridging, routing, gas and settlement ourselves. That’s the
                        edge: new sources and flows are ours to build, not a ticket we file with a vendor.
                    </p>

                    <div className="mt-8 grid grid-cols-1 gap-5 border-t border-white/[0.06] pt-6 sm:grid-cols-2">
                        <div>
                            <p className="text-sm font-semibold text-white">Gasless, every route</p>
                            <p className="mt-1 text-xs leading-5 text-secondary-text">
                                Users sign once and never hold a gas token — we cover it underneath.
                            </p>
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-white">Sources no one else has</p>
                            <p className="mt-1 text-xs leading-5 text-secondary-text">
                                Hyperliquid and Polymarket today, with more prediction markets and perp
                                DEXes coming.
                            </p>
                        </div>
                    </div>
                </div>

                <div data-deposit-reveal style={{ transitionDelay: '100ms' }} className="mx-auto w-full max-w-[460px]">
                    <OrchestrationDiagram />
                </div>
            </div>
        </div>
    </section>
)

// The "image on the right" for the section above: many sources funnel into a
// single Layerswap orchestration node (the hero of the diagram), then one clean
// output. Decorative — no live state.
const OrchestrationDiagram = () => (
    <div className="relative rounded-2xl">
        <div
            className="pointer-events-none absolute -inset-8 -z-10 rounded-[2.5rem] bg-primary/10 blur-3xl"
            aria-hidden="true"
        />
        <div className="overflow-hidden rounded-2xl bg-secondary-800/40 backdrop-blur-sm">
            <div className="flex items-center gap-2 bg-secondary-900/40 px-4 py-3">
                <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/70" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                </span>
                <span className="font-mono text-xs text-secondary-text">orchestration</span>
            </div>

            <div className="px-5 py-6">
                {/* Sources — small, secondary */}
                <p className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-text">
                    any source
                </p>
                <div className="mx-auto mt-3 flex max-w-[330px] flex-wrap justify-center gap-1.5">
                    {SOURCE_CHIPS.map((label) => {
                        const hi = HIGHLIGHT_SOURCES.includes(label)
                        return (
                            <span
                                key={label}
                                className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                                    hi
                                        ? 'border-primary/40 bg-primary/10 text-primary-100'
                                        : 'border-white/10 bg-white/[0.03] text-secondary-text'
                                }`}
                            >
                                <span className={`h-1 w-1 rounded-full ${hi ? 'bg-primary' : 'bg-secondary-text/50'}`} />
                                {label}
                            </span>
                        )
                    })}
                </div>

                {/* Funnel: many → one */}
                <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="mt-1 h-9 w-full" aria-hidden="true">
                    {[16, 58, 100, 142, 184].map((x) => (
                        <path
                            key={x}
                            d={`M${x} 0 C ${x} 24, 100 16, 100 40`}
                            fill="none"
                            className="stroke-primary/30"
                            strokeWidth="1"
                        />
                    ))}
                </svg>

                {/* Orchestration node — the hero */}
                <div className="relative mx-auto max-w-[300px]">
                    <div
                        className="pointer-events-none absolute -inset-3 -z-10 rounded-2xl bg-primary/20 blur-xl"
                        aria-hidden="true"
                    />
                    <div className="rounded-2xl border border-primary/50 bg-primary/15 px-5 py-4 text-center ring-1 ring-primary/30">
                        <LayerswapLogo className="mx-auto h-6 w-auto text-primary-logoColor" />
                        <p className="mt-2 text-sm font-semibold text-white">We run everything in between</p>
                        <div className="mt-2.5 flex flex-wrap justify-center gap-1">
                            {['bridge', 'route', 'sponsor gas', 'settle'].map((s) => (
                                <span
                                    key={s}
                                    className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-secondary-text"
                                >
                                    {s}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                {/* One clean output */}
                <svg viewBox="0 0 200 32" preserveAspectRatio="none" className="h-8 w-full" aria-hidden="true">
                    <path
                        d="M100 0 L100 32"
                        fill="none"
                        className="stroke-emerald-400/50"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                    />
                </svg>

                {/* Destination — small, secondary */}
                <div className="mx-auto flex max-w-[300px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-secondary-900/60 px-4 py-2.5">
                    <div className="text-left">
                        <p className="text-xs font-medium text-white">Your address</p>
                        <p className="font-mono text-[10px] text-secondary-text">Solana · USDC</p>
                    </div>
                    <Badge tone="positive">gasless</Badge>
                </div>
            </div>
        </div>
    </div>
)

const CallToAction = () => (
    <section className="border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
            <div data-deposit-reveal className="max-w-2xl">
                <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    Ready to get started?
                </h2>
                <p className="mt-5 text-lg leading-8 text-secondary-text">
                    Grab an API key, paste the snippet, set your destination address — that’s the whole
                    integration. Want a walkthrough first? We’re happy to show you.
                </p>
                <div className="mt-9 flex items-center gap-x-5">
                    <IntegrationContactLinks />
                </div>
            </div>
        </div>
    </section>
)

/* ───────────────────────── shared bits ───────────────────────── */

const Badge = ({
    tone = 'primary',
    children,
}: {
    tone?: 'primary' | 'positive' | 'muted'
    children: React.ReactNode
}) => {
    const tones = {
        primary: 'bg-primary/15 text-primary-100 ring-primary/25',
        positive: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
        muted: 'bg-white/5 text-secondary-text ring-white/10',
    }
    return (
        <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ring-1 ${tones[tone]}`}
        >
            {children}
        </span>
    )
}

export default DepositLanding
