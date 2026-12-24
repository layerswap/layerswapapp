import LayerswapLogo from './LayerswapLogo'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useScrollDirection } from '@/lib/utils'
import { ChevronDown } from 'lucide-react'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu'
import clsx from 'clsx'
import { bridgeNetworkLinks } from '@/content/bridgeNetworks'

const navigation = [
    { name: 'Explorer', action: 'nav_explorer', target: '_blank', href: '/explorer/' },
    { name: 'Help Center', action: 'nav_help', target: '_self', href: '/help/' },
    { name: 'Testnet', action: 'nav_testnet', target: '_blank', href: 'https://testnet.layerswap.io/' },
    { name: 'Docs', action: 'nav_docs', target: '_blank', href: 'https://docs.layerswap.io/home' }
]

const transferPages = [
    ...bridgeNetworkLinks.map(({ href, label }) => ({ href, name: `${label} guide` })),
    { href: '/transfer/solana', name: 'Bridging to Solana' },
    { href: '/transfer/ton', name: 'Bridging USDT to TON' },
    { href: '/transfer/dai', name: 'Swapping old DAI to new DAI on Starknet' },
    { href: '/transfer/starknet_usdc', name: 'Migrating USDC.e to USDC on Starknet' },
]

type TransfersDropdownProps = {
    variant: 'desktop' | 'mobile'
}

const TransfersDropdown = ({ variant }: TransfersDropdownProps) => {
    const isDesktop = variant === 'desktop'

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className={
                    clsx({
                        'text-sm font-semibold leading-6 text-white hover:opacity-70 transition-all duration-200 flex items-center gap-1 outline-none': isDesktop,
                        'text-xs min-w-max rounded-full w-full sm:w-fit text-center px-3 py-1 border border-white/10 bg-secondary-500 bg-blur-md bg-opacity-30 outline-none flex items-center gap-1 justify-center': !isDesktop
                    })
                }
            >
                User Guides
                <ChevronDown className={"h-3 w-3 sm:h-4 sm:w-4"} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align={isDesktop ? "end" : "start"} className={'w-fit space-y-1.5 rounded-2xl'}>
                {transferPages.map((transfer) => (
                    <DropdownMenuItem key={transfer.name} asChild className='bg-secondary-500 hover:bg-secondary-400! w-full rounded-lg'>
                        <Link
                            href={transfer.href}
                            data-telemetry-action="nav_guide"
                            className="cursor-pointer w-full"
                        >
                            <span className="text-sm text-secondary-text">{transfer.name}</span>
                        </Link>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

type NavigationLinksProps = {
    variant: 'desktop' | 'mobile'
}

const NavigationLinks = ({ variant }: NavigationLinksProps) => {
    const router = useRouter()
    const isDesktop = variant === 'desktop'

    return (
        <>
            {navigation.map((item, index) => (
                <Link
                    key={isDesktop ? item.name : index}
                    href={item.href}
                    target={item.target}
                    data-telemetry-action={item.action}
                    className={
                        isDesktop
                            ? `text-sm font-semibold leading-6 text-white hover:opacity-70 transition-all duartion-200 flex items-center ${item.name === 'TRAIN' && 'underline decoration-primary underline-offset-2'}`
                            : `text-xs min-w-max rounded-full w-full sm:w-fit text-center px-3 py-1 border border-white/10 bg-secondary-500 bg-blur-md bg-opacity-30 ${router.pathname === item.href && 'brightness-200'} ${item.name === 'TRAIN' && '!border-primary/50'}`
                    }
                >
                    {isDesktop ? <p>{item.name}</p> : item.name}
                </Link>
            ))}
        </>
    )
}

const Header = () => {

    const scrollDirection = useScrollDirection();

    return (
        <header className={`inset-x-0 z-50 w-full mx-auto sticky border-b border-transparent lg:border-white/10 backdrop-blur-md bg-opacity-50 bg-secondary-900 ${scrollDirection === "down" ? "-top-32" : "top-0"} transition-all duration-500`}>
            <nav className="flex justify-between items-center border-b border-white/10 lg:border-transparent px-6 py-3 lg:px-8 max-w-6xl mx-auto" aria-label="Global">
                <div className="flex lg:flex-1">
                    <Link href="/" aria-label='Home' className="-m-1.5 p-1.5">
                        <LayerswapLogo className='h-8 w-auto text-primary-logoColor' />
                    </Link>
                </div>
                <div className="hidden lg:flex lg:gap-x-12 col-start-3 justify-end items-center">
                    <NavigationLinks variant="desktop" />
                    <TransfersDropdown variant="desktop" />
                </div>
            </nav>
            <nav className={`flex flex-row overflow-x-auto scrollbar:hidden gap-2 items-center border-b border-white/10 lg:border-transparent p-3 lg:px-8 max-w-6xl mx-auto lg:hidden transition-all duration-500`}>
                <NavigationLinks variant="mobile" />
                <TransfersDropdown variant="mobile" />
            </nav>
        </header>
    )
}

export default Header
