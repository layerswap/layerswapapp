import Link from 'next/link'

export default function IntegrationContactLinks({ className = '' }: { className?: string }) {
    return (
        <div className={`flex flex-wrap items-center gap-x-5 gap-y-3 ${className}`}>
            <Link
                href="https://layerswap.io/dashboard/chat"
                data-telemetry-action="chat_with_us"
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700"
            >
                Chat with us
            </Link>
            <Link
                href="https://docs.layerswap.io/widget/deposit-widget"
                data-telemetry-action="read_docs"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-white hover:text-primary-text"
            >
                Read the docs
            </Link>
        </div>
    )
}
