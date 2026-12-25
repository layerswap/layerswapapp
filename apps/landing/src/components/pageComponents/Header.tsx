import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react'
import { Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/DropdownMenu'
import { bridgeNetworkLinks } from '@/content/bridgeNetworks'
import LayerswapLogo from './LayerswapLogo'

const navigation = [
    { name: 'Networks', action: 'nav_networks', href: '/networks' },
    { name: 'Explorer', action: 'nav_explorer', href: '/explorer/', external: true },
    { name: 'Help Center', action: 'nav_help', href: '/help/' },
    { name: 'Docs', action: 'nav_docs', href: 'https://docs.layerswap.io/home', external: true },
]
const transferPages = [
    { href: '/networks', name: 'All networks' },
    ...bridgeNetworkLinks.map(({ href, label }) => ({ href, name: `${label} guide` })),
    { href: '/transfer/solana', name: 'Bridging to Solana' },
    { href: '/transfer/ton', name: 'Bridging USDT to TON' },
]

export default function Header() {
    const [menuOpen, setMenuOpen] = useState(false)
    const guidesFromKeyboard = useRef(false)
    const { pathname } = useRouter()
    const noMouseAutoFocus = (event: Event) => { if (!guidesFromKeyboard.current) event.preventDefault() }
    const closeMenu = () => setMenuOpen(false)
    useEffect(() => { document.body.style.overflow = menuOpen ? 'hidden' : '' }, [menuOpen])
    return <>
        <header className={`sticky top-0 z-50 border-b border-white/7 backdrop-blur-lg ${pathname === '/' ? 'bg-secondary-900/94' : 'bg-secondary-700/94'}`}>
            <div className="mx-auto flex min-h-14 w-full max-w-356 items-center justify-between gap-7 px-4 md:px-8">
                <Link href="/" aria-label="Layerswap home" className="-ml-2 shrink-0"><LayerswapLogo className="h-8 w-auto" /></Link>
                <nav className="flex items-center gap-7 max-[821px]:hidden" aria-label="Main navigation">
                    {navigation.map(item => <Link key={item.href} href={item.href} data-telemetry-action={item.action} className="inline-flex min-h-11 items-center gap-1.75 whitespace-nowrap text-sm font-medium text-secondary-text hover:text-primary-text aria-[current=page]:text-primary-text"
                        target={item.external ? '_blank' : undefined} rel={item.external ? 'noreferrer' : undefined}
                        aria-current={pathname.replace(/\/$/, '') === item.href.replace(/\/$/, '') ? 'page' : undefined}>
                        {item.name}
                    </Link>)}
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger className="group inline-flex min-h-11 items-center gap-1.75 whitespace-nowrap text-sm font-medium text-secondary-text hover:text-primary-text data-[state=open]:text-primary-text"
                            onPointerDown={() => { guidesFromKeyboard.current = false }} onKeyDown={() => { guidesFromKeyboard.current = true }}>
                            User Guides <ChevronDown size={15} className="group-data-[state=open]:rotate-180" aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="center" sideOffset={12} collisionPadding={16}
                            className="flex flex-col gap-2 overflow-y-auto rounded-3xl bg-secondary-600 p-3 shadow-sm ring-1 ring-primary-text/10"
                            onCloseAutoFocus={noMouseAutoFocus} {...{ onOpenAutoFocus: noMouseAutoFocus }}>
                            {transferPages.map(({ href, name }) => <DropdownMenuItem key={href} asChild
                                className="whitespace-nowrap rounded-xl bg-transparent py-1.5 pl-2 pr-3 text-sm text-secondary-text transition-none focus:bg-secondary-500 focus:text-primary-text">
                                <Link href={href} data-telemetry-action="nav_guide">{name}</Link>
                            </DropdownMenuItem>)}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </nav>
                {pathname === '/' ? null : <Link href="/app" data-telemetry-action="launch_app" className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-primary-500 px-3 py-1.5 text-sm font-semibold text-primary-buttonTextColor transition-[filter] duration-200 hover:brightness-125 max-[821px]:hidden plausible-event-name=App+Launched">Launch app <ArrowUpRight size={16} aria-hidden="true" /></Link>}
                <button type="button" className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-500 text-secondary-text hover:text-primary-text max-[821px]:flex" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen}>{menuOpen ? <X size={24} /> : <Menu size={24} />}</button>
            </div>
        </header>
        {menuOpen ? <nav className={`fixed inset-x-0 bottom-0 top-14 z-40 hidden flex-col overflow-y-auto px-4 pb-6 max-[821px]:flex ${pathname === '/' ? 'bg-secondary-900' : 'bg-secondary-700'}`} aria-label="Phone navigation">
            {navigation.map(item => <Link key={item.href} href={item.href} data-telemetry-action={item.action} onClick={closeMenu} className="flex min-h-14 items-center border-b border-white/7 text-sm font-medium text-secondary-text hover:text-primary-text aria-[current=page]:text-primary-text"
                target={item.external ? '_blank' : undefined} rel={item.external ? 'noreferrer' : undefined}
                aria-current={pathname.replace(/\/$/, '') === item.href.replace(/\/$/, '') ? 'page' : undefined}>
                {item.name}
            </Link>)}
            <Disclosure>
                <DisclosureButton className="group flex min-h-14 items-center justify-between border-b border-white/7 text-sm font-medium text-secondary-text hover:text-primary-text data-open:text-primary-text">
                    User Guides <ChevronDown size={15} className="group-data-open:rotate-180" aria-hidden="true" />
                </DisclosureButton>
                <DisclosurePanel className="flex flex-col">
                    {transferPages.slice(1).map(({ href, name }) => <Link key={href} href={href} data-telemetry-action="nav_guide" onClick={closeMenu} className="flex min-h-14 items-center pl-4 text-sm text-secondary-text hover:text-primary-text">{name}</Link>)}
                </DisclosurePanel>
            </Disclosure>
            <Link href="/app" data-telemetry-action="launch_app" onClick={closeMenu} className="mt-auto flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-primary-500 font-semibold text-primary-buttonTextColor transition-[filter] duration-200 hover:brightness-125 plausible-event-name=App+Launched">Launch app <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </nav> : null}
    </>
}
