import Link from 'next/link'
import type { NetworkLink } from '@/lib/networkSeo/catalogue'
import NetworkIcon from './NetworkIcon'

export default function NetworkCard({ network }: { network: NetworkLink }) {
    const more = network.tokenCount - network.tokenPreview.length
    return <li className="bg-secondary-500 ring-secondary-300 shadow-black/6.5 hover:bg-secondary-400 relative cursor-pointer rounded-[14px] transition-colors duration-200 p-6 shadow ring max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:p-3">
        <NetworkIcon name={network.name} logo={network.logo} size={32} className="rounded-md" />
        <div className="space-y-2 pt-6 max-sm:min-w-0 max-sm:space-y-0 max-sm:pt-0">
            <h2 className="text-base font-medium">
                <Link href={`/transfer/${network.slug}`} prefetch={false} className="before:absolute before:inset-0">{network.name} bridge</Link>
            </h2>
            <p className="text-secondary-text line-clamp-2 max-sm:line-clamp-1 max-sm:text-sm">
                {network.tokenPreview.join(', ')}{more > 0 ? ` and ${more} more` : null}
                {network.canSend && network.canReceive ? null : <>. {network.canReceive ? 'Receive only' : 'Send only'}</>}
            </p>
        </div>
    </li>
}
