import Link from 'next/link'
import GitHubLogo from '@/components/icons/GitHubLogo'
import TwitterLogo from '@/components/icons/TwitterLogo'
import YouTubeLogo from '@/components/icons/YouTubeLogo'
import LayerswapLogo from './LayerswapLogo'

const columns = [
    { name: 'Product', links: [
        { label: 'Swap & bridge', href: '/app' },
        { label: 'All networks', href: '/networks' },
        { label: 'Explorer', href: '/explorer/' },
    ] },
    { name: 'Resources', links: [
        { label: 'Help Center', href: '/help/' },
        { label: 'User guides', href: 'https://docs.layerswap.io/home' },
        { label: 'Starknet bridge', href: '/transfer/starknet' },
        { label: 'Fuel bridge', href: '/transfer/fuel' },
    ] },
    { name: 'Developers', links: [
        { label: 'Documentation', href: 'https://docs.layerswap.io/home' },
        { label: 'Integrations', href: 'https://learn.layerswap.io/user-docs/partners-and-integrations' },
        { label: 'Testnet', href: 'https://testnet.layerswap.io/' },
        { label: 'GitHub', href: 'https://github.com/layerswap' },
    ] },
]
const socials = [
    { label: 'X', href: 'https://twitter.com/layerswap', Icon: TwitterLogo },
    { label: 'GitHub', href: 'https://github.com/layerswap/layerswapapp', Icon: GitHubLogo },
    { label: 'YouTube', href: 'https://www.youtube.com/@layerswaphq', Icon: YouTubeLogo },
]

export default function Footer() {
    return <footer className="border-t border-secondary-300 bg-secondary-700 text-primary-text antialiased" aria-label="Site footer">
        <div className="mx-auto w-full max-w-7xl px-5 md:px-10">
            <div className="grid grid-cols-3 gap-x-4 gap-y-8 pb-8.75 pt-11.25 max-[381px]:grid-cols-2 md:grid-cols-[1.5fr_repeat(3,1fr)] md:gap-0 md:pb-15.5 md:pt-19">
                <div className="max-md:col-span-full md:pr-12.5">
                    <Link href="/" aria-label="Layerswap home" className="-ml-3 inline-flex"><LayerswapLogo className="h-auto w-40 md:w-45.5" /></Link>
                    <p className="mt-4.5 max-w-72.5 text-sm leading-[1.8] text-secondary-text md:max-w-60">Your crypto. Your destination.<br />Move between chains with Layerswap.</p>
                    <div className="mt-7 flex items-center gap-2.5">{socials.map(({ label, href, Icon }) => <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}
                        className="flex size-10 items-center justify-center rounded-full border border-secondary-300 text-secondary-text hover:border-primary-text-placeholder hover:text-primary-text"><Icon className="size-4.25" aria-hidden="true" /></a>)}</div>
                </div>
                {columns.map(column => <nav key={column.name} className="border-secondary-300 md:border-l md:pl-9" aria-label={column.name}>
                    <h3 className="mb-5 mt-2.5 text-[15px] font-medium md:text-[17px]">{column.name}</h3>
                    <ul>{column.links.map(link => <li key={link.href}><Link href={link.href} className="inline-flex min-h-10 items-center text-[12px] text-secondary-text hover:text-primary-text md:text-[13px]">{link.label}</Link></li>)}</ul>
                </nav>)}
            </div>
            <div className="flex justify-between gap-3.75 border-t border-secondary-300 pb-7.5 pt-6.25 text-xs leading-[1.8] text-secondary-text max-md:flex-col md:items-center md:gap-6">
                <p>© {new Date().getFullYear()} Layerswap Labs, Inc. All rights reserved.</p>
                <div className="flex flex-wrap gap-6 *:hover:text-primary-text">
                    <a href="https://docs.layerswap.io/legal/privacy-policy">Privacy Policy</a>
                    <a href="https://docs.layerswap.io/legal/terms-of-service">Terms of Service</a>
                </div>
            </div>
        </div>
    </footer>
}
