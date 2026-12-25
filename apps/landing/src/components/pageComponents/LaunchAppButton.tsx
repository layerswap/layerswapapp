import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

type LaunchAppButtonProps = {
    className?: string
    compact?: boolean
    onClick?: () => void
}

export default function LaunchAppButton({ className = '', compact = false, onClick }: LaunchAppButtonProps) {
    const sizeClasses = compact ? 'h-9 rounded-lg pl-3 text-sm' : 'h-11 space-x-1 rounded-xl pl-4'

    return (
        <Link
            href="/app"
            data-telemetry-action="launch_app"
            onClick={onClick}
            className={`relative group flex shrink-0 items-center justify-center overflow-hidden bg-primary pr-4 font-semibold hover:shadow-lg hover:shadow-primary-700/50 active:scale-90 transition duration-200 plausible-event-name=App+Launched ${sizeClasses} ${className}`}
        >
            <span>Launch App</span>
            <span aria-hidden="true" className="relative -ml-0.5 flex items-center translate-x-3">
                <span className="absolute left-1/10 w-1/2 h-1/10 rounded-full bg-white origin-left scale-x-0 transition duration-300 group-hover:scale-x-100" />
                <ChevronRight size={compact ? 16 : 20} className="stroke-white -translate-x-2 transition duration-300 group-hover:translate-x-0" />
            </span>
        </Link>
    )
}
