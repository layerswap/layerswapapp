import Image from 'next/image'
import { useState } from 'react'

type IconProps = { name: string; logo?: string | null; size?: number; className?: string }

// Network logos follow the Layerswap widget: square with small corners (`rounded` at 16px, `rounded-md` at 36px).
export default function NetworkIcon(props: IconProps) {
    const size = props.size ?? 44
    return <Logo {...props} shape={size <= 20 ? 'rounded' : size <= 40 ? 'rounded-md' : 'rounded-lg'} />
}

// Token logos in the app are round.
export function TokenIcon(props: IconProps) {
    return <Logo {...props} shape="rounded-full" />
}

// A network logo used as a badge on a token logo. As in the app, the image itself is square and the
// badge's frame (rounded, with a border) does the rounding.
export function NetworkBadgeLogo(props: IconProps) {
    return <Logo {...props} shape="" />
}

// The app's connected wallets icons (ui-kit's WalletsIcons), for networks and tokens: two logos, then how many more there
// are. The count is wider than the app's only when it has more digits than fit.
export function LogoStack({ items, total }: { items: { name: string; logo?: string | null }[]; total: number }) {
    const shown = items.slice(0, 2)
    return <span className="flex shrink-0 -space-x-2" aria-hidden="true">
        {shown.map(item => <span key={item.name} className="border-secondary-600 bg-secondary-700 size-6 shrink-0 overflow-hidden rounded-md border-2">
            <Logo name={item.name} logo={item.logo} size={20} shape="" />
        </span>)}
        {total > shown.length ? <span className="bg-secondary-600 text-primary-text flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md p-1 text-xs">
            +{total - shown.length}
        </span> : null}
    </span>
}

function Logo({ name, logo, size = 44, className = '', shape }: IconProps & { shape: string }) {
    const [failedLogo, setFailedLogo] = useState<string | null>(null)
    const showLogo = logo && logo !== failedLogo
    return <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${shape} ${showLogo ? '' : 'bg-secondary-400 text-secondary-text text-xs font-semibold'} ${className}`}
        style={{ width: size, height: size }} aria-hidden="true">
        {showLogo ? <Image src={logo} alt="" width={size} height={size} unoptimized className="size-full object-contain"
            onError={() => setFailedLogo(logo)} />
            : <span>{Array.from(name).slice(0, 2).join('').toUpperCase()}</span>}
    </span>
}
