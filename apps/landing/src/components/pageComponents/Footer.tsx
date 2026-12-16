import Link from 'next/link'
import GitHubLogo from '@/components/icons/GitHubLogo'
import TwitterLogo from '@/components/icons/TwitterLogo'
import YouTubeLogo from '@/components/icons/YouTubeLogo'
import LayerswapLogo from './LayerswapLogo'
import styles from './Site.module.css'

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
    return <footer className={`${styles.theme} ${styles.footer}`} aria-label="Site footer">
        <div className={styles.container}>
            <div className={styles.footerGrid}>
                <div className={styles.footerBrand}>
                    <Link href="/" aria-label="Layerswap home" className={styles.logo}><LayerswapLogo /></Link>
                    <p>Your crypto. Your destination.<br />Move between chains with Layerswap.</p>
                    <div className={styles.socials}>{socials.map(({ label, href, Icon }) => <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}><Icon aria-hidden="true" /></a>)}</div>
                </div>
                {columns.map(column => <nav key={column.name} className={styles.footerColumn} aria-label={column.name}>
                    <h3>{column.name}</h3>
                    <ul>{column.links.map(link => <li key={link.href}><Link href={link.href}>{link.label}</Link></li>)}</ul>
                </nav>)}
            </div>
            <div className={styles.footerBottom}>
                <p>© {new Date().getFullYear()} Layerswap Labs, Inc. All rights reserved.</p>
                <div>
                    <a href="https://docs.layerswap.io/legal/privacy-policy">Privacy Policy</a>
                    <a href="https://docs.layerswap.io/legal/terms-of-service">Terms of Service</a>
                </div>
            </div>
        </div>
    </footer>
}
