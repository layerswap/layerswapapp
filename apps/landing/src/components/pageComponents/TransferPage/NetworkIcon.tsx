import Image from 'next/image'
import { useState } from 'react'

type IconProps = { name: string; logo?: string | null; size: number; className?: string; priority?: boolean }

export default function NetworkIcon({ name, logo, size, className = '', priority }: IconProps) {
    const [failedLogo, setFailedLogo] = useState<string | null>(null)
    const showLogo = logo && logo !== failedLogo
    return <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${showLogo ? '' : 'bg-secondary-400 text-secondary-text text-xs font-semibold'} ${className}`}
        style={{ width: size, height: size }} aria-hidden="true">
        {showLogo ? <Image src={logo} alt="" width={size} height={size} unoptimized priority={priority} className="size-full object-contain"
            onError={() => setFailedLogo(logo)} />
            : <span>{Array.from(name).slice(0, 2).join('').toUpperCase()}</span>}
    </span>
}

export function LogoStack({ items, total }: { items: { name: string; logo?: string | null }[]; total: number }) {
    const shown = items.slice(0, 2)
    return <span className="flex shrink-0 -space-x-2" aria-hidden="true">
        {shown.map(item => <span key={item.name} className="border-secondary-600 bg-secondary-700 size-6 shrink-0 overflow-hidden rounded-md border-2">
            <NetworkIcon name={item.name} logo={item.logo} size={20} />
        </span>)}
        {total > shown.length ? <span className="bg-secondary-600 text-primary-text flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md p-1 text-xs">
            +{total - shown.length}
        </span> : null}
    </span>
}
