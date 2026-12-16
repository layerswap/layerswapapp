import { useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react'
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, ExternalLink, FlaskConical, Globe, Map, MessageSquareText, ScrollText, X, type LucideIcon } from 'lucide-react'
import LayerswapLogo from './LayerswapLogo'
import styles from './Site.module.css'

type Page = { name: string; action: string; href: string; external?: boolean }
type Props = {
    onClose: () => void
    navigation: Page[]
    transferPages: { name: string; href: string }[]
}

const icons: Record<string, LucideIcon> = { Networks: Globe, Explorer: ScrollText, 'Help Center': MessageSquareText, Docs: BookOpen, Testnet: FlaskConical }

// A group and a row of the Layerswap app's menu (packages/widget/core/src/components/Menu/Menu.tsx), with its classes.
const row = 'relative flex w-full cursor-pointer select-none items-center gap-4 px-4 py-3 text-primary-text hover:bg-secondary-400 focus-visible:-outline-offset-2!'
const rowEnd = 'absolute right-3 size-4'
function Group({ children }: { children: ReactNode }) {
    return <div className="divide-y divide-secondary-300 overflow-hidden rounded-xl bg-secondary-500">{children}</div>
}
function Row({ page, onClose }: { page: Page; onClose: () => void }) {
    const Icon = icons[page.name]
    return <Link href={page.href} onClick={onClose} data-telemetry-action={page.action} className={row}
        target={page.external ? '_blank' : undefined} rel={page.external ? 'noreferrer' : undefined}>
        {Icon ? <Icon className="size-5" aria-hidden="true" /> : null}{page.name}
        {page.external ? <ExternalLink className={rowEnd} aria-hidden="true" /> : <ChevronRight className={rowEnd} aria-hidden="true" />}
    </Link>
}

// The phone menu: it opens from the top, as tall as its rows, with the page header's logo and button in the same
// place. This site's pages are in the first group and the ones that open a new tab in the second.
export default function MobileNavigation({ onClose, navigation, transferPages }: Props) {
    // Focus goes to the dialog itself on open, not to its first link (Headless UI's default).
    const dialog = useRef<HTMLElement | null>(null)
    return (
        <Dialog ref={dialog} initialFocus={dialog} open onClose={onClose} className={`${styles.mobileDialog} outline-none`}>
            <DialogBackdrop className={styles.backdrop} />
            <DialogPanel className={`${styles.theme} fixed inset-x-0 top-0 max-h-dvh overflow-y-auto overscroll-contain rounded-b-3xl bg-secondary-700 text-sm font-medium`}>
                <DialogTitle className="sr-only">Navigation</DialogTitle>
                {/* Stays in view while a long list scrolls on a small phone. */}
                <div className={`${styles.headerInner} ${styles.mobileTop} sticky top-0 z-10 bg-secondary-700`}>
                    <Link href="/" onClick={onClose} aria-label="Layerswap home" className={styles.logo}><LayerswapLogo /></Link>
                    <button type="button" className={styles.menuButton} onClick={onClose} aria-label="Close navigation"><X size={24} aria-hidden="true" /></button>
                </div>
                <div className="flex flex-col gap-3 px-4 pb-4 pt-2 min-[761px]:px-8">
                    <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
                        <Group>
                            {navigation.filter(page => !page.external).map(page => <Row key={page.href} page={page} onClose={onClose} />)}
                            <details className="group">
                                <summary className={`${row} list-none [&::-webkit-details-marker]:hidden`}>
                                    <Map className="size-5" aria-hidden="true" />User Guides
                                    <ChevronDown className={`${rowEnd} group-open:rotate-180`} aria-hidden="true" />
                                </summary>
                                <div className="pb-2">
                                    {transferPages.map(page => <Link key={page.href} href={page.href} onClick={onClose} data-telemetry-action="nav_guide"
                                        className="block py-2.5 pl-13 pr-3 text-secondary-text hover:bg-secondary-400 hover:text-primary-text focus-visible:-outline-offset-2!">{page.name}</Link>)}
                                </div>
                            </details>
                        </Group>
                        <Group>
                            {[...navigation.filter(page => page.external), { name: 'Testnet', action: 'nav_testnet', href: 'https://testnet.layerswap.io/', external: true }]
                                .map(page => <Row key={page.href} page={page} onClose={onClose} />)}
                        </Group>
                    </nav>
                    <Link href="/app" onClick={onClose} data-telemetry-action="launch_app" className={`${styles.button} plausible-event-name=App+Launched`}>Launch app <ArrowRight size={18} aria-hidden="true" /></Link>
                </div>
            </DialogPanel>
        </Dialog>
    )
}
