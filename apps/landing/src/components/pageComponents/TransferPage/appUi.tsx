import type { ReactNode } from 'react'
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, Menu, Wallet, X } from 'lucide-react'
import NetworkIcon, { NetworkBadgeLogo, TokenIcon } from './NetworkIcon'

export type Endpoint = { name: string; logo: string | null; symbol: string; tokenLogo: string | null }

export function AppShell({ className = '', frameClassName = '', children }: { className?: string; frameClassName?: string; children: ReactNode }) {
    return <div className={`rounded-[25px] bg-linear-to-t from-secondary-800 to-secondary-300 p-px ${frameClassName}`}>
        <div className={`h-full overflow-hidden rounded-3xl bg-secondary-700 p-4 ${className}`}>{children}</div>
    </div>
}

export function AppHeader() {
    return <div className="flex h-9 items-center justify-end text-secondary-text">
        <span className="flex items-center gap-x-1">
            <span className="inline-flex rounded-lg p-1.5"><Wallet className="mx-0.5 size-6" /></span>
            <span className="inline-flex rounded-lg py-1.5"><Menu className="mx-1.5 size-6" /></span>
        </span>
    </div>
}

function RouteDisplay({ endpoint }: { endpoint: Endpoint }) {
    return <>
        <span className="relative inline-flex size-7 shrink-0 items-center">
            <TokenIcon name={endpoint.symbol} logo={endpoint.tokenLogo} size={24} />
            <span className="absolute left-[13px] top-3.5 flex size-4 overflow-hidden rounded border border-secondary-500 bg-secondary-400">
                <NetworkBadgeLogo name={endpoint.name} logo={endpoint.logo} size={14} />
            </span>
        </span>
        <span className="ml-2 flex min-w-0 grow flex-col overflow-hidden text-primary-text">
            <span className="text-base font-medium leading-5">{endpoint.symbol}</span>
            <span className="truncate whitespace-nowrap text-sm font-normal leading-4 text-secondary-text">{endpoint.name}</span>
        </span>
    </>
}

function TokenPill({ endpoint }: { endpoint: Endpoint }) {
    return <div className="flex min-w-0 items-center rounded-[20px] bg-secondary-300 py-1.5 pl-2 font-semibold">
        <RouteDisplay endpoint={endpoint} />
        <span className="ml-auto px-2"><ChevronDown className="size-4 text-secondary-text" /></span>
    </div>
}

function SwapPanel({ label, endpoint, action }: { label: string; endpoint: Endpoint; action?: ReactNode }) {
    return <div className="flex w-full flex-col space-y-6.75 rounded-[20px] bg-secondary-500 p-4 pb-3.75">
        <div className="flex h-7 items-center justify-between gap-2">
            <span className="text-base font-normal leading-5 text-secondary-text">{label}</span>
            {action}
        </div>
        <div className="grid grid-cols-[1fr_auto] items-start gap-1">
            <div className="min-w-0">
                <div className="flex h-12 items-center text-[28px] leading-[34px] text-secondary-text">0</div>
                <div className="flex h-5 items-center text-base font-medium leading-5 text-secondary-text">$0</div>
            </div>
            <TokenPill endpoint={endpoint} />
        </div>
    </div>
}

function AddAddress() {
    return <span className="flex items-center space-x-1 rounded-lg bg-secondary-400 px-2 py-1 text-sm text-secondary-text">
        <span className="px-0.5 text-lg leading-none">+</span><span>Add Address</span><ChevronDown className="size-4" />
    </span>
}

export function SwapForm({ from, to }: { from: Endpoint | null; to: Endpoint | null }) {
    return <div className="flex flex-col gap-2">
        <div className="relative flex flex-col gap-2">
            {from ? <SwapPanel label="Send from" endpoint={from} /> : null}
            {from && to ? <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-lg text-secondary-text">
                <ArrowUpDown className="h-auto w-7 rounded-lg bg-secondary-300 p-1" />
            </span> : null}
            {to ? <SwapPanel label="Receive at" endpoint={to} action={<AddAddress />} /> : null}
        </div>
        <div className="relative flex min-h-12 w-full items-center justify-center rounded-[14px] bg-primary-500 px-2 py-3 font-medium text-primary-buttonTextColor md:px-3">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3"><Wallet className="size-6" /></span>
            <span className="grow text-center">Connect a wallet</span>
        </div>
    </div>
}

export type Transfer = { from: Endpoint | null; to: Endpoint | null }

function HistorySide({ endpoint, className = '' }: { endpoint: Endpoint | null; className?: string }) {
    if (!endpoint) return <div className={`flex items-center gap-2 p-3 ${className}`}>
        <span className="size-8 shrink-0 rounded-full bg-secondary-300" />
        <span className="h-3 w-16 rounded bg-secondary-300" />
    </div>
    return <div className={`flex min-w-0 items-center gap-2 p-3 ${className}`}>
        <span className="relative size-8 shrink-0">
            <TokenIcon name={endpoint.symbol} logo={endpoint.tokenLogo} size={30} />
            <span className="absolute -bottom-0.5 -right-1 flex size-[18px] overflow-hidden rounded-md border border-secondary-500 bg-secondary-400">
                <NetworkBadgeLogo name={endpoint.name} logo={endpoint.logo} size={16} />
            </span>
        </span>
        <span className="flex min-w-0 flex-col space-y-0.5">
            <span className="truncate text-base leading-5 text-primary-text">{endpoint.symbol}</span>
            <span className="truncate text-sm leading-4 text-secondary-text">{endpoint.name}</span>
        </span>
    </div>
}

export function TransferHistory({ transfers }: { transfers: Transfer[] }) {
    return <>
        <div className="flex h-9 items-center text-lg font-semibold text-secondary-text">
            <ChevronLeft className="mr-2 size-6" /><span className="grow">Transactions</span><X className="size-6" />
        </div>
        <div className="mt-2 space-y-3">
            {transfers.map(({ from, to }, index) => <div key={index}>
                <div className="relative z-10 grid grid-cols-2 overflow-hidden rounded-[14px] bg-secondary-500">
                    <HistorySide endpoint={from} className="pr-4" />
                    <HistorySide endpoint={to} className="flex-row-reverse rounded-[14px] bg-secondary-400 pl-4 text-right" />
                    <span className="absolute left-1/2 top-1/2 flex h-7 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md bg-secondary-400">
                        <ChevronRight className="size-5 text-primary-text" />
                    </span>
                </div>
                {index === 0 ? <div className="-mt-2 flex items-center justify-center gap-1.5 rounded-b-[20px] bg-[#2f2b1d] pb-1.5 pt-3.5 text-sm font-bold text-[#ffc94a]">
                    <span className="size-4 rounded-full bg-[#DF8B16]" />In Progress
                </div> : null}
            </div>)}
        </div>
    </>
}

export function TokenRow({ symbol, tokenLogo, name, logo }: Endpoint) {
    return <div className="relative flex items-center justify-between gap-2 overflow-hidden py-1.5 pl-2 pr-3">
        <TokenIcon name={symbol} logo={tokenLogo} size={36} />
        <div className="flex w-full min-w-0 flex-col gap-1 pb-0.5">
            <span className="text-base font-medium leading-5">{symbol}</span>
            <span className="flex min-w-0 items-center gap-1 pr-2">
                <NetworkIcon name={name} logo={logo} size={16} />
                <span className="truncate whitespace-nowrap text-xs text-secondary-text">{name}</span>
            </span>
        </div>
    </div>
}

export const networkRow = 'relative flex items-center gap-2 overflow-hidden rounded-[14px] bg-secondary-500 py-2 pl-2 pr-7'
