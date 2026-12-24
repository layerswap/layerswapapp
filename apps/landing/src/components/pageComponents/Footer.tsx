import GitHubLogo from "@/components/icons/GitHubLogo"
import TwitterLogo from "@/components/icons/TwitterLogo"
import YouTubeLogo from "@/components/icons/YouTubeLogo"
import Link from "next/link"

const socialLinks = [
    {
        name: 'Twitter',
        href: 'https://twitter.com/layerswap',
        icon: TwitterLogo,
    },
    {
        name: 'GitHub',
        href: 'https://github.com/layerswap/layerswapapp',
        icon: GitHubLogo,
    },
    {
        name: 'YouTube',
        href: 'https://www.youtube.com/@layerswaphq',
        icon: YouTubeLogo,
    },
]

const Footer = () => {
    return (
        <footer aria-labelledby="footer-heading" className="relative">
            <h2 id="footer-heading" className="sr-only">
                Footer
            </h2>
            <div className="mx-auto max-w-6xl overflow-hidden px-6 py-6 md:grid grid-cols-3  lg:px-8">
                <div className="flex justify-center space-x-6 order-3 md:place-self-end">
                    {socialLinks.map((item) => (
                        <Link target="_blank" key={item.name} href={item.href} className="text-gray-400 hover:text-gray-500">
                            <span className="sr-only">{item.name}</span>
                            <item.icon className="h-6 w-6" aria-hidden="true" />
                        </Link>
                    ))}
                </div>
                <div className="flex justify-center mt-3 md:mt-0 gap-6 order-2 place-self-center">
                    <Link target="_blank" href="https://docs.layerswap.io/legal/privacy-policy" className="text-xs leading-6 text-primary-text-muted hover:text-opacity-70 duration-200 transition-all">
                        Privacy Policy
                    </Link>
                    <Link target="_blank" href="https://docs.layerswap.io/legal/terms-of-service" className="text-xs leading-6 text-primary-text-muted hover:text-opacity-70 duration-200 transition-all">
                        Terms of Services
                    </Link>
                </div>
                <div className="mt-3 order-1 md:mt-0 md:place-self-start">
                    <p className="text-center text-xs text-primary-text-muted leading-6">
                        &copy; {new Date().getFullYear()} Layerswap Labs, Inc. All rights reserved.
                    </p>
                </div>
            </div>
        </footer>
    )
}

export default Footer
