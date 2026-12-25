import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

type LaunchAppButtonProps = {
    className?: string
    onClick?: () => void
}

export default function LaunchAppButton({ className = '', onClick }: LaunchAppButtonProps) {
    return (
        <Link
            href="/app"
            data-telemetry-action="launch_app"
            onClick={onClick}
            className={`relative group flex h-11 shrink-0 items-center justify-center space-x-1 overflow-hidden rounded-xl bg-primary px-4 font-semibold hover:shadow-lg hover:shadow-primary-700/50 active:scale-90 transition duration-200 plausible-event-name=App+Launched ${className}`}
        >
            <span>Launch App</span>
            <span aria-hidden="true" className="flex items-center -space-x-3 translate-x-3">
                <span className="w-2.5 h-0.5 rounded-full bg-white origin-left scale-x-0 transition duration-300 group-hover:scale-x-100" />
                <ChevronRight className="h-5 w-5 stroke-white -translate-x-2 transition duration-300 group-hover:translate-x-0" />
            </span>
        </Link>
    )
}
