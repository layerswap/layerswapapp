import { Menu, Wallet } from 'lucide-react'

type Props = {
    kind: 'swap' | 'deposit'
    failed: boolean
    onRetry: () => void
}

export default function WidgetLoadingState({ kind, failed, onRetry }: Props) {
    if (failed) return (
        <div data-widget-loading className="mx-auto flex min-h-[448px] w-full max-w-[470px] flex-col items-center justify-center gap-4 rounded-3xl bg-secondary-700 p-6 text-center text-sm text-secondary-text" role="alert">
            <p>Unable to load the widget. Please try again.</p>
            <button type="button" onClick={onRetry} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">
                Try again
            </button>
        </div>
    )
    return (
        <div role="status">
            <span className="sr-only">Loading widget…</span>
            {kind === 'deposit' ? <DepositSkeleton /> : <SwapSkeleton />}
        </div>
    )
}

function SwapSkeleton() {
    return (
        <div data-widget-loading aria-hidden="true" className="mx-auto w-full max-w-[470px] rounded-3xl bg-secondary-700 sm:pb-4">
            <div className="flex items-center justify-between px-4 py-2 text-secondary-500">
                <div className="flex h-10 w-[112px] items-center gap-2 rounded-lg bg-secondary-500 p-1.5">
                    <div className="size-7 rounded-md bg-secondary-300" />
                    <div className="size-7 rounded-md bg-secondary-300" />
                    <div className="size-7 rounded-md bg-secondary-300" />
                </div>
                <div className="flex items-center gap-x-2 sm:gap-x-1">
                    <div className="p-2 sm:p-1.5"><Wallet className="size-6" /></div>
                    <div className="p-2 sm:p-1.5"><Menu className="size-6" strokeWidth="2" /></div>
                </div>
            </div>
            <div className="flex flex-col gap-2 px-4">
                <div className="relative flex flex-col gap-2">
                    <TokenSkeleton />
                    <div className="absolute top-1/2 left-1/2 z-10 size-7 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-lg bg-secondary-400" />
                    <TokenSkeleton />
                </div>
                <div className="h-12 animate-pulse rounded-[12px] bg-primary" />
            </div>
        </div>
    )
}

function TokenSkeleton() {
    return (
        <div className="h-[156px] animate-pulse rounded-[16px] bg-secondary-500 px-4 pt-[71px]">
            <div className="ml-auto h-12 w-40 rounded-[16px] bg-secondary-300" />
        </div>
    )
}

function DepositSkeleton() {
    return (
        <div data-widget-loading aria-hidden="true" className="mx-auto w-full max-w-[470px] rounded-3xl bg-secondary-700 px-4 pt-4 pb-4">
            <div className="flex flex-col gap-3">
                <div className="flex h-8 items-center">
                    <div className="h-5 w-24 animate-pulse rounded-md bg-secondary-500" />
                </div>
                <div className="h-px bg-secondary-400" />
                <div className="flex animate-pulse flex-col gap-2">
                    <div className="mt-0.5 mb-1 ml-1 h-3 w-44 rounded-sm bg-secondary-500" />
                    {[0, 1, 2].map(card => (
                        <div key={card} className="flex items-start gap-3.5 rounded-[16px] bg-secondary-500 px-4 py-3.5">
                            <div className="size-[46px] shrink-0 rounded-[12px] border border-secondary-400 bg-secondary-700" />
                            <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
                                <div className="h-3.5 w-28 rounded-sm bg-secondary-400" />
                                <div className="h-3 w-40 max-w-full rounded-sm bg-secondary-400" />
                            </div>
                            <div className="mt-2.5 size-5 shrink-0 rounded-sm bg-secondary-400" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
