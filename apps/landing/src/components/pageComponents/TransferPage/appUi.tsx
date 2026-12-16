import type { ReactNode } from 'react'
import { ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, Menu, X } from 'lucide-react'
import NetworkIcon, { NetworkBadgeLogo, TokenIcon } from './NetworkIcon'

// Static copies of Layerswap app UI (layerswap.io/app), with the app's own classes.
export type Endpoint = { name: string; logo: string | null; symbol: string; tokenLogo: string | null }

// The 1px gradient border layerswap.io/app draws around its widget (a p-px frame on a
// from-secondary-800 to-secondary-300 gradient). Used by the illustrations; the live widget's
// frame is solid instead (Quartz.module.css .widgetFrame).
export const appFrame = 'rounded-[25px] bg-linear-to-t from-secondary-800 to-secondary-300 p-px'

// The app widget container, inside that border. frameClassName sizes the whole card.
export function AppShell({ className = '', frameClassName = '', children }: { className?: string; frameClassName?: string; children: ReactNode }) {
    return <div className={`${appFrame} ${frameClassName}`}>
        <div className={`h-full overflow-hidden rounded-3xl bg-secondary-700 p-4 ${className}`}>{children}</div>
    </div>
}

// The app's wallet icon (its "Connect wallet" header button and "Connect a wallet" button).
function WalletIcon({ className }: { className?: string }) {
    return <svg className={className} strokeWidth="2" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path stroke="currentColor" d="M3 15.1021V6.72875C3 5.75359 3 5.266 3.19856 4.89623C3.35879 4.59782 3.60628 4.35378 3.90891 4.19579C4.28392 4 4.77841 4 5.76738 4H16.066C17.0549 4 17.5494 4 17.9244 4.19579C18.227 4.35378 18.4745 4.59782 18.6348 4.89623C18.8333 5.266 18.8333 5.75359 18.8333 6.72875V8.23385M5.76738 21H19.2326C20.2216 21 20.7161 21 21.0911 20.8042C21.3937 20.6462 21.6412 20.4022 21.8014 20.1038C22 19.734 22 19.2464 22 18.2712V10.545C22 9.56983 22 9.08225 21.8014 8.71248C21.6412 8.41407 21.3937 8.17003 21.0911 8.01204C20.7161 7.81625 20.2216 7.81625 19.2326 7.81625H5.76738C4.77841 7.81625 4.28392 7.81625 3.90891 8.01204C3.60628 8.17003 3.35879 8.41407 3.19856 8.71248C3 9.08225 3 9.56983 3 10.545V18.2713C3 19.2464 3 19.734 3.19856 20.1038C3.35879 20.4022 3.60628 20.6462 3.90891 20.8042C4.28392 21 4.77841 21 5.76738 21ZM14.0834 13.3793H17.6019C17.699 13.3793 17.7778 13.3016 17.7778 13.2058C17.7778 13.11 17.6991 13.0323 17.6019 13.0323H14.0834C13.9862 13.0323 13.9074 13.11 13.9074 13.2058C13.9074 13.3016 13.9862 13.3793 14.0834 13.3793Z" />
    </svg>
}

// The app widget's header: wallet and menu buttons.
export function AppHeader() {
    return <div className="flex h-9 items-center justify-end text-secondary-text">
        <span className="flex items-center gap-x-1">
            <span className="inline-flex rounded-lg p-1.5"><WalletIcon className="mx-0.5 size-6" /></span>
            <span className="inline-flex rounded-lg py-1.5"><Menu className="mx-1.5 size-6" /></span>
        </span>
    </div>
}

// The app's selected route (Input/RoutePicker/Routes.tsx SelectedRouteDisplay): a 24px token in a 28px box with a
// 16px bordered badge at left 13px, top 14px holding a 14px network logo, then the symbol over the network.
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

// Selected token button in the swap form: token logo with a network badge, symbol, network.
export function TokenPill({ endpoint }: { endpoint: Endpoint }) {
    return <div className="flex min-w-0 items-center rounded-2xl bg-secondary-300 py-1.5 pl-2 font-semibold">
        <RouteDisplay endpoint={endpoint} />
        <span className="ml-auto px-2"><ChevronDown className="size-4 text-secondary-text" /></span>
    </div>
}

// "Send from" / "Receive at" panel of the swap form before an amount is entered: the input's "0" placeholder and $0.
function SwapPanel({ label, endpoint, action }: { label: string; endpoint: Endpoint; action?: ReactNode }) {
    return <div className="flex w-full flex-col space-y-6.75 rounded-2xl bg-secondary-500 p-4 pb-3.75">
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

// "Add Address" button in the Receive at panel.
export function AddAddress() {
    return <span className="flex items-center space-x-1 rounded-lg bg-secondary-400 px-2 py-1 text-sm text-secondary-text">
        <span className="px-0.5 text-lg leading-none">+</span><span>Add Address</span><ChevronDown className="size-4" />
    </span>
}

// The app's swap form with a route selected and no amount yet: both panels, the reverse button, and "Connect a wallet".
export function SwapForm({ from, to }: { from: Endpoint | null; to: Endpoint | null }) {
    return <div className="flex flex-col gap-2">
        <div className="relative flex flex-col gap-2">
            {from ? <SwapPanel label="Send from" endpoint={from} /> : null}
            {from && to ? <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-lg text-secondary-text">
                <ArrowUpDown className="h-auto w-7 rounded-lg bg-secondary-300 p-1" />
            </span> : null}
            {to ? <SwapPanel label="Receive at" endpoint={to} action={<AddAddress />} /> : null}
        </div>
        <div className="relative flex min-h-12 w-full items-center justify-center rounded-xl bg-primary-500 px-2 py-3 font-medium text-primary-buttonTextColor md:px-3">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3"><WalletIcon className="size-6" /></span>
            <span className="grow text-center">Connect a wallet</span>
        </div>
    </div>
}

export type Transfer = { from: Endpoint | null; to: Endpoint | null }

// One side of a transaction: the token with its network's badge, then the symbol over the network. A side that is
// not known is drawn as the app's loading placeholder.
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

// The app's transactions list (Pages/SwapHistory/HistorySummary.tsx) without amounts: what was sent on the left, what
// is received on the right. The first one is still on its way and has a status strip under it, in the app's yellow.
export function TransferHistory({ transfers }: { transfers: Transfer[] }) {
    return <>
        <div className="flex h-9 items-center text-lg font-semibold text-secondary-text">
            <ChevronLeft className="mr-2 size-6" /><span className="grow">Transactions</span><X className="size-6" />
        </div>
        <div className="mt-2 space-y-3">
            {transfers.map(({ from, to }, index) => <div key={index}>
                <div className="relative z-10 grid grid-cols-2 overflow-hidden rounded-xl bg-secondary-500">
                    <HistorySide endpoint={from} className="pr-4" />
                    <HistorySide endpoint={to} className="flex-row-reverse rounded-xl bg-secondary-400 pl-4 text-right" />
                    <span className="absolute left-1/2 top-1/2 flex h-7 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md bg-secondary-400">
                        <ChevronRight className="size-5 text-primary-text" />
                    </span>
                </div>
                {index === 0 ? <div className="-mt-2 flex items-center justify-center gap-1.5 rounded-b-2xl bg-[#2f2b1d] pb-1.5 pt-3.5 text-sm font-bold text-[#ffc94a]">
                    <span className="size-4 rounded-full bg-[#DF8B16]" />In Progress
                </div> : null}
            </div>)}
        </div>
    </>
}

// The token picker's search (ui-kit common/Search.tsx and its SearchIcon and FilledX): 40px high with 8px corners,
// lighter while focused, with a button that clears it and leaves the focus in the field. Escape clears it too.
export function AppSearch({ value, onChange, label, controls, className = '' }: {
    value: string; onChange: (value: string) => void; label: string; controls: string; className?: string
}) {
    return <label className={`relative flex h-10 cursor-text items-center rounded-lg bg-secondary-500 px-2 focus-within:bg-secondary-300 ${className}`}>
        <span className="mr-2 flex size-6 shrink-0 items-center justify-center text-secondary-text">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M16.6 18L10.3 11.7C9.8 12.1 9.225 12.4167 8.575 12.65C7.925 12.8833 7.23333 13 6.5 13C4.68333 13 3.14583 12.3708 1.8875 11.1125C0.629167 9.85417 0 8.31667 0 6.5C0 4.68333 0.629167 3.14583 1.8875 1.8875C3.14583 0.629167 4.68333 0 6.5 0C8.31667 0 9.85417 0.629167 11.1125 1.8875C12.3708 3.14583 13 4.68333 13 6.5C13 7.23333 12.8833 7.925 12.65 8.575C12.4167 9.225 12.1 9.8 11.7 10.3L18 16.6L16.6 18ZM6.5 11C7.75 11 8.8125 10.5625 9.6875 9.6875C10.5625 8.8125 11 7.75 11 6.5C11 5.25 10.5625 4.1875 9.6875 3.3125C8.8125 2.4375 7.75 2 6.5 2C5.25 2 4.1875 2.4375 3.3125 3.3125C2.4375 4.1875 2 5.25 2 6.5C2 7.75 2.4375 8.8125 3.3125 9.6875C4.1875 10.5625 5.25 11 6.5 11Z" /></svg>
        </span>
        <input type="search" value={value} onChange={event => onChange(event.target.value)}
            onKeyDown={event => { if (event.key === 'Escape') onChange('') }}
            placeholder={label} aria-label={label} aria-controls={controls} autoComplete="off" spellCheck={false}
            className="block w-full min-w-0 appearance-none border-0 bg-transparent px-0 py-2 text-base text-primary-text outline-none placeholder:text-primary-text-placeholder focus:ring-0 focus-visible:outline-none! [&::-webkit-search-cancel-button]:appearance-none" />
        {value ? <button type="button" aria-label="Clear search" onMouseDown={event => event.preventDefault()} onClick={() => onChange('')}
            className="ml-2 flex size-4 shrink-0 cursor-pointer items-center justify-center text-primary-text-placeholder">
            <svg className="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M17.0782 17.078C16.1347 18.02 15.0105 18.7615 13.7732 19.258C12.5392 19.758 11.2812 20.008 10.0002 20.008C8.70576 20.0053 7.42424 19.7506 6.22719 19.258C4.98987 18.7615 3.86569 18.02 2.92219 17.078C1.98018 16.1345 1.23866 15.0103 0.742188 13.773C0.249604 12.576 -0.00513782 11.2944 -0.0078125 10C-0.0078125 8.719 0.242188 7.46 0.742188 6.227C1.23871 4.98969 1.98022 3.86551 2.92219 2.922C3.86569 1.98004 4.98987 1.23853 6.22719 0.742005C7.42424 0.249446 8.70576 -0.0052954 10.0002 -0.00799561C11.2812 -0.00799561 12.5402 0.242005 13.7732 0.742005C15.0105 1.23848 16.1347 1.98 17.0782 2.922C18.0201 3.86551 18.7617 4.98969 19.2582 6.227C19.7507 7.42406 20.0055 8.70558 20.0082 10C20.0082 11.281 19.7582 12.54 19.2582 13.773C18.7617 15.0103 18.0202 16.1345 17.0782 17.078ZM7.51619 6.461C7.44918 6.39241 7.36882 6.3383 7.28006 6.302C7.19131 6.26571 7.09605 6.24801 7.00019 6.25C6.79994 6.24828 6.60666 6.32344 6.46019 6.46C6.32363 6.60648 6.24846 6.79976 6.25019 7C6.25019 7.203 6.32019 7.375 6.46019 7.516L8.94619 10L6.46219 12.484C6.39342 12.5509 6.33911 12.6313 6.30265 12.72C6.26618 12.8088 6.24833 12.9041 6.25019 13C6.25019 13.203 6.32019 13.383 6.46019 13.54C6.61719 13.68 6.79719 13.75 7.00019 13.75C7.20319 13.75 7.37519 13.68 7.51619 13.54L10.0002 11.054L12.4842 13.538C12.6252 13.678 12.7972 13.749 13.0002 13.749C13.2032 13.749 13.3832 13.679 13.5402 13.539C13.6767 13.3925 13.7519 13.1993 13.7502 12.999C13.7523 12.9032 13.7348 12.808 13.6986 12.7192C13.6625 12.6305 13.6086 12.5501 13.5402 12.483L11.0542 10L13.5382 7.516C13.6782 7.375 13.7492 7.203 13.7492 7C13.7509 6.79976 13.6757 6.60648 13.5392 6.46C13.3927 6.32344 13.1994 6.24828 12.9992 6.25C12.9034 6.24788 12.8082 6.26543 12.7194 6.30154C12.6307 6.33766 12.5503 6.39159 12.4832 6.46L10.0002 8.946L7.51619 6.461Z" /></svg>
        </button> : null}
    </label>
}

// Token row of the token picker: round token logo, symbol, network badge and name.
export function TokenRow({ symbol, tokenLogo, name, logo, note, children }: Endpoint & { note?: string; children?: ReactNode }) {
    return <div className="relative flex items-center justify-between gap-2 overflow-hidden py-1.5 pl-2 pr-3">
        <TokenIcon name={symbol} logo={tokenLogo} size={36} />
        <div className="flex w-full min-w-0 flex-col gap-1 pb-0.5">
            <span className="text-base font-medium leading-5">{symbol}</span>
            <span className="flex min-w-0 items-center gap-1 pr-2">
                <NetworkIcon name={name} logo={logo} size={16} />
                <span className="truncate whitespace-nowrap text-xs text-secondary-text">{name}{note ? ` · ${note}` : ''}</span>
            </span>
        </div>
        {children}
    </div>
}

// Network row of the token picker's "All Networks" list.
export const networkRow = 'group/item relative flex items-center gap-2 overflow-hidden rounded-xl bg-secondary-500 py-2 pl-2 pr-7 hover:bg-secondary-400'
