import { useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react'
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, ExternalLink, FlaskConical, Globe, Map, MessageSquareText, ScrollText, X, type LucideIcon } from 'lucide-react'
import LayerswapLogo from './LayerswapLogo'

type Page = { name: string; action: string; href: string; external?: boolean }
type Props = {
    onClose: () => void
    navigation: Page[]
    transferPages: { name: string; href: string }[]
}

const icons: Record<string, LucideIcon> = { Networks: Globe, Explorer: ScrollText, 'Help Center': MessageSquareText, Docs: BookOpen, Testnet: FlaskConical }

const row = 'relative flex w-full cursor-pointer select-none items-center gap-4 px-4 py-3 text-primary-text hover:bg-secondary-400'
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

export default function MobileNavigation({ onClose, navigation, transferPages }: Props) {
    const dialog = useRef<HTMLElement | null>(null)
    return (
        <Dialog ref={dialog} initialFocus={dialog} open onClose={onClose} className="relative z-80 outline-none">
            <DialogBackdrop className="fixed inset-0 bg-secondary-900/70 backdrop-blur-sm" />
            <DialogPanel className="fixed text-primary-text antialiased inset-x-0 top-0 max-h-dvh overflow-y-auto overscroll-contain rounded-b-3xl bg-secondary-700 text-sm font-medium">
                <DialogTitle className="sr-only">Navigation</DialogTitle>
                <div className="sticky top-0 z-10 flex min-h-14 items-center justify-between bg-secondary-700 px-4 md:px-8">
                    <Link href="/" onClick={onClose} aria-label="Layerswap home" className="shrink-0"><LayerswapLogo className="h-8 w-auto" /></Link>
                    <button type="button" className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-500 text-secondary-text hover:text-primary-text" onClick={onClose} aria-label="Close navigation"><X size={24} aria-hidden="true" /></button>
                </div>
                <div className="flex flex-col gap-3 px-4 pb-4 pt-2 md:px-8">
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
                                        className="block py-2.5 pl-13 pr-3 text-secondary-text hover:bg-secondary-400 hover:text-primary-text">{page.name}</Link>)}
                                </div>
                            </details>
                        </Group>
                        <Group>
                            {[...navigation.filter(page => page.external), { name: 'Testnet', action: 'nav_testnet', href: 'https://testnet.layerswap.io/', external: true }]
                                .map(page => <Row key={page.href} page={page} onClose={onClose} />)}
                        </Group>
                    </nav>
                    <Link href="/app" onClick={onClose} data-telemetry-action="launch_app" className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl bg-primary-500 px-4 py-3 text-base font-medium text-primary-buttonTextColor transition-[filter] duration-200 hover:brightness-125 plausible-event-name=App+Launched">Launch app <ArrowRight size={18} aria-hidden="true" /></Link>
                </div>
            </DialogPanel>
        </Dialog>
    )
}
