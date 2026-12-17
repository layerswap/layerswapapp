import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import dynamic from 'next/dynamic'
import { ArrowUpRight, ChevronDown, Menu } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/DropdownMenu'
import { bridgeNetworkLinks } from '@/content/bridgeNetworks'
import LayerswapLogo from './LayerswapLogo'
import styles from './Site.module.css'

const MobileNavigation = dynamic(() => import('./MobileNavigation'), { ssr: false })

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
    { href: '/transfer/sei', name: 'Migrating to Sei EVM' },
    { href: '/transfer/dai', name: 'Swapping old DAI to new DAI on Starknet' },
    { href: '/transfer/starknet_usdc', name: 'Migrating USDC.e to USDC on Starknet' },
]

export default function Header() {
    const [mobileOpen, setMobileOpen] = useState(false)
    const menuButton = useRef<HTMLButtonElement>(null)
    // Whether the guides menu was opened from the keyboard. Opened with a mouse or touch, nothing is
    // focused for you, as in the Layerswap app's popovers; from the keyboard, Radix's menu focus stays.
    const guidesFromKeyboard = useRef(false)
    const { pathname } = useRouter()
    // The home page's hero has its own Launch App button, so the header's shows only once that one is
    // scrolled out of view. Hidden, it keeps its space and the links beside it do not move.
    const [heroLaunchInView, setHeroLaunchInView] = useState(pathname === '/')
    useEffect(() => {
        const heroLaunch = document.getElementById('hero-launch-app')
        if (!heroLaunch) return
        // Behind the 56px sticky header counts as out of view.
        const observer = new IntersectionObserver(([entry]) => setHeroLaunchInView(entry.isIntersecting), { rootMargin: '-56px 0px 0px' })
        observer.observe(heroLaunch)
        return () => observer.disconnect()
    }, [])
    const closeMenu = () => {
        setMobileOpen(false)
        // The mobile menu dialog puts focus back on the menu button when it closes: take it off again.
        requestAnimationFrame(() => { if (document.activeElement === menuButton.current) menuButton.current?.blur() })
    }
    const noMouseAutoFocus = (event: Event) => { if (!guidesFromKeyboard.current) event.preventDefault() }
    return <>
        <header className={`${styles.theme} ${styles.header}`}>
            <div className={styles.headerInner}>
                <Link href="/" aria-label="Layerswap home" className={styles.logo}><LayerswapLogo /></Link>
                <nav className={styles.desktopNav} aria-label="Main navigation">
                    {navigation.map(item => <Link key={item.href} href={item.href} data-telemetry-action={item.action} className={styles.navLink}
                        target={item.external ? '_blank' : undefined} rel={item.external ? 'noreferrer' : undefined}
                        aria-current={pathname.replace(/\/$/, '') === item.href.replace(/\/$/, '') ? 'page' : undefined}>
                        {item.name}
                    </Link>)}
                    {/* Non-modal, so the page still scrolls and takes clicks while the menu is open. No focus moves
                        on open or close with a mouse: not into the menu, and not back to the trigger after a click. */}
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger className={styles.guideTrigger}
                            onPointerDown={() => { guidesFromKeyboard.current = false }} onKeyDown={() => { guidesFromKeyboard.current = true }}>
                            User Guides <ChevronDown size={15} aria-hidden="true" />
                        </DropdownMenuTrigger>
                        {/* onOpenAutoFocus is not in the content's types but Radix passes it on to its focus scope. */}
                        {/* The app's popover (ui-kit shadcn/popover.tsx) with plain text links. Hidden with its button, which
                            the menu button replaces at 820px, so that it is not left open on a window made narrower. */}
                        <DropdownMenuContent align="center" sideOffset={12} collisionPadding={16}
                            className={`${styles.theme} flex max-[821px]:hidden max-h-(--radix-dropdown-menu-content-available-height) flex-col gap-2 overflow-y-auto rounded-3xl bg-secondary-600 p-3 shadow-sm ring-1 ring-primary-text/10`}
                            onCloseAutoFocus={noMouseAutoFocus} {...{ onOpenAutoFocus: noMouseAutoFocus }}>
                            {transferPages.map(({ href, name }) => <DropdownMenuItem key={href} asChild
                                className="whitespace-nowrap rounded-xl bg-transparent py-1.5 pl-2 pr-3 text-sm text-secondary-text transition-none focus:bg-secondary-500 focus:text-primary-text focus-visible:outline-none!">
                                <Link href={href} data-telemetry-action="nav_guide">{name}</Link>
                            </DropdownMenuItem>)}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </nav>
                <Link href="/app" data-telemetry-action="launch_app" className={`${styles.button} ${styles.headerCta} ${heroLaunchInView ? 'invisible' : ''} plausible-event-name=App+Launched`}>Launch app <ArrowUpRight size={16} aria-hidden="true" /></Link>
                <button ref={menuButton} type="button" className={styles.menuButton} onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}><Menu size={24} /></button>
            </div>
        </header>
        {mobileOpen ? <MobileNavigation onClose={closeMenu} navigation={navigation} transferPages={transferPages} /> : null}
    </>
}
