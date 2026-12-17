import { useEffect, useState } from "react"
import useSWR from "swr"
import { useIsFetching, useQueryClient } from "@tanstack/react-query"
import { useEvmStore } from "@layerswap/wallet-evm/base"
import { formatUnits, type Address } from "viem"
import { HugeiconsIcon } from "@hugeicons/react"
import { LinkSquare02Icon } from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { RefreshButton } from "@/components/ui/refresh-button"
import { ExtendedAddress } from "@/components/extended-address"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { LoadingFallback } from "@/components/ui/loading-fallback"
import { Icons } from "@/components/icons"
import { ClaimConnect } from "@/components/claim/claim-connect"
import { ClaimContent } from "@/components/claim/claim-wallet"
import { useVaultVerification, useVaultatoryClaim } from "@/hooks/useVaultatoryClaim"
import { usePendingFees } from "@/hooks/usePendingFees"
import { apiClient, TRACKED_ADDRESS_LIMIT, type TrackedAddress } from "@/lib/layerSwapApiClient"
import { claimPublicClient } from "@/lib/vaultatory/client"
import { BASE_CHAIN_ID, formatUsdc } from "@/lib/vaultatory/contract"
import { claimSettings as settings } from "@/lib/vaultatory/settings"
import { AddressDialog, type AddressAction } from "./address-dialog"
import { PendingFeeAmount } from "./pending-fee-amount"

export function TrackedAddressTable() {
    const { data, error, isLoading, isValidating, mutate } = useSWR("/tracked-addresses", () => apiClient.GetTrackedAddressesAsync())
    const entries = data?.data ?? []
    const pendingFees = usePendingFees(entries.map(entry => entry.address))
    const problem = !data?.data && (data?.error?.message || error?.response?.data?.error?.message || (error && "Couldn’t load your watchlist. Use Refresh to try again."))
    const [action, setAction] = useState<AddressAction | null>(null)
    const [claimBusy, setClaimBusy] = useState(false)
    const [touchInput, setTouchInput] = useState(false)
    useEffect(() => {
        const media = window.matchMedia("(hover: none)")
        const update = () => setTouchInput(media.matches)
        update()
        media.addEventListener("change", update)
        return () => media.removeEventListener("change", update)
    }, [])
    const isReconnecting = useEvmStore(state => state.wagmiAccount.status === "reconnecting")
    const queryClient = useQueryClient()
    const verification = useVaultVerification(claimPublicClient, settings)
    const fetchingBalances = useIsFetching({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings?.vault] }) > 0
    const loadingBalances = useIsFetching({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings?.vault], predicate: query => query.state.data === undefined }) > 0
    const loading = isLoading || verification.isLoading || loadingBalances || isReconnecting
    function refreshBalances() {
        void mutate()
        void pendingFees.mutate()
        if (settings) {
            void verification.refetch()
            void queryClient.invalidateQueries({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings.vault] })
        }
    }
    const pendingInfoTrigger = (
        <Button type="button" variant="ghost" size="icon-xs" aria-label="About pending balance" className="size-4 p-0 text-muted-foreground">
            <Icons.info className="size-3.5" aria-hidden="true" />
        </Button>
    )
    return (
        <section aria-labelledby="tracked-addresses-heading" className="overflow-hidden rounded-3xl border bg-card">
            <div className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                <div className="flex items-center gap-1">
                    <h2 id="tracked-addresses-heading" className="font-medium">Tracked addresses
                        {entries.length >= TRACKED_ADDRESS_LIMIT - 5 && <span className="ml-3 text-sm font-normal tabular-nums text-muted-foreground">{entries.length} / {TRACKED_ADDRESS_LIMIT}</span>}
                    </h2>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button type="button" variant="ghost" size="icon-sm" aria-label="About tracked addresses" className="text-muted-foreground">
                                <Icons.info className="size-4" aria-hidden="true" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent align="start" aria-label="About tracked addresses" className="max-w-[calc(100vw-2rem)] gap-2">
                            <p><span className="font-medium">Pending:</span> Fees waiting for distribution.</p>
                            <p><span className="font-medium">Claimable:</span> USDC ready to withdraw on Base.</p>
                            <p>Claim with the receiving wallet. Gas is paid in ETH on Base.</p>
                        </PopoverContent>
                    </Popover>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {(entries.length > 0 || problem) && <RefreshButton size="default" refreshing={!loading && (isValidating || fetchingBalances || verification.isFetching || pendingFees.isValidating)} disabled={loading} aria-label="Refresh balances" onClick={refreshBalances} />}
                    {settings && <ClaimConnect disabled={loading || claimBusy} />}
                </div>
            </div>
            <LoadingFallback isLoading={isLoading} className="h-56">
                {problem ? <p role="alert" className="p-8 text-center text-sm text-muted-foreground">{problem}</p> : entries.length ? (
                    <Table className="min-w-[900px]">
                        <caption className="sr-only">Claimable and pending USDC per tracked address</caption>
                        <TableHeader className="bg-muted/40">
                            <TableRow>
                                <TableHead className="w-[22%] pl-5">Label</TableHead>
                                <TableHead className="w-1/4">Address</TableHead>
                                <TableHead><span className="sr-only">Explorer</span></TableHead>
                                <TableHead className="text-right">Claimable USDC</TableHead>
                                <TableHead className="text-right">
                                    <span className="inline-flex items-center gap-0.5">
                                        Pending USDC
                                        {touchInput ? (
                                            <Popover>
                                                <PopoverTrigger asChild>{pendingInfoTrigger}</PopoverTrigger>
                                                <PopoverContent aria-label="About pending balance" className="w-64 font-normal" onOpenAutoFocus={event => event.preventDefault()}>
                                                    Earned integrator fees awaiting distribution.
                                                </PopoverContent>
                                            </Popover>
                                        ) : (
                                            <Tooltip>
                                                <TooltipTrigger asChild>{pendingInfoTrigger}</TooltipTrigger>
                                                <TooltipContent sideOffset={6}>Earned integrator fees awaiting distribution.</TooltipContent>
                                            </Tooltip>
                                        )}
                                    </span>
                                </TableHead>
                                <TableHead className="w-60 pr-5 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>{entries.map(entry => <TrackedAddressRow key={entry.id} entry={entry} busy={claimBusy} onAction={setAction} onBusyChange={setClaimBusy}
                            pendingAmount={pendingFees.data?.[entry.address.toLowerCase()]} pendingLoading={pendingFees.isLoading && !pendingFees.error} />)}</TableBody>
                    </Table>
                ) : <p className="px-6 py-14 text-center text-sm text-muted-foreground">Add an EVM address to see its pending and claimable USDC.</p>}
            </LoadingFallback>
            <div className="flex justify-end border-t bg-muted/20 px-5 py-4">
                <Button variant="outline" className="self-end sm:self-auto" onClick={() => setAction({ kind: "add", entry: null })} disabled={isLoading || !!problem || entries.length >= TRACKED_ADDRESS_LIMIT}><Icons.add />Add address</Button>
            </div>
            {action && <AddressDialog action={action} entries={entries} onClose={() => setAction(null)} onSaved={() => { setAction(null); void mutate() }} />}
            {entries.length > 0 && verification.isError && <p role="alert" className="border-t px-5 py-3 text-sm text-destructive">Couldn’t read balances on Base. Use Refresh to try again.</p>}
        </section>
    )
}

function TrackedAddressRow({ entry, busy, onAction, onBusyChange, pendingAmount, pendingLoading }: {
    entry: TrackedAddress; busy: boolean
    pendingAmount?: bigint | null; pendingLoading: boolean
    onAction: (action: AddressAction) => void; onBusyChange: (busy: boolean) => void
}) {
    const [open, setOpen] = useState(false)
    const state = useVaultatoryClaim(settings, claimPublicClient, entry.address as Address)
    const { balance, verification, transaction, connection, phase, canClaim, reloading } = state
    const amount = !verification.isError && balance.isSuccess ? balance.data : undefined
    const connected = !!connection.address && connection.status === "connected"
    const showTransaction = !!transaction && (transaction.status === "pending" || !amount)
    const canOpen = !busy && (showTransaction || canClaim)
    return (
        <>
            <TableRow>
                <TableCell className="max-w-56 pl-5">
                    <p className="truncate font-medium" title={entry.label ?? undefined}>{entry.label || <span className="font-normal text-muted-foreground">Unlabeled</span>}</p>
                    {connected && <span className="text-xs text-muted-foreground">Connected wallet</span>}
                </TableCell>
                <TableCell><ExtendedAddress address={entry.address} copyable /></TableCell>
                <TableCell>
                    <a href={`https://basescan.org/address/${entry.address}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${entry.address} on BaseScan (opens in a new tab)`} className="inline-flex items-center gap-1 transition-colors hover:text-muted-foreground hover:underline">
                        Explorer <HugeiconsIcon icon={LinkSquare02Icon} className="size-4" aria-hidden="true" />
                    </a>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                    {settings && balance.isPending && !verification.isError ? <Skeleton className="ml-auto h-5 w-24" /> : amount === undefined ? <span className="text-muted-foreground">Unavailable</span> : <span title={`${formatUnits(amount, 6)} USDC`}>{formatUsdc(amount)}</span>}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                    <PendingFeeAmount amount={pendingAmount} loading={pendingLoading} />
                </TableCell>
                <TableCell className="pr-5">
                    <div className="flex items-center justify-end gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button type="button" size="sm" variant="outline" aria-disabled={!canOpen} className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50" onClick={() => { if (canOpen) setOpen(true) }}>
                                    {!showTransaction && reloading && <Icons.spinner className="size-4 animate-spin" aria-hidden="true" />}
                                    {showTransaction && (transaction.status === "pending" ? <Icons.spinner className="size-4 animate-spin" aria-hidden="true" /> : transaction.status === "confirmed" ? <Icons.check className="size-4" aria-hidden="true" /> : <Icons.warning className="size-4" aria-hidden="true" />)}
                                    {showTransaction ? "View transaction" : "Claim"}<span className="sr-only"> for {entry.label || entry.address}</span>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent sideOffset={6}>{showTransaction ? transaction.status === "pending" ? "Claim pending. View transaction status." : "View your claim result." : canClaim ? "Claim this address’s allocation." : "Claiming requires this connected address and an available balance."}</TooltipContent>
                        </Tooltip>
                        <DropdownMenu>
                            <DropdownMenuTrigger className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors enabled:cursor-pointer hover:bg-muted">
                                <Icons.ellipsis className="size-4" /><span className="sr-only">Actions for {entry.label || entry.address}</span>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="text-muted-foreground">
                                <DropdownMenuItem asChild className="text-foreground" onSelect={() => onAction({ kind: "edit", entry })}><button type="button" className="w-full enabled:cursor-pointer">Edit</button></DropdownMenuItem>
                                <DropdownMenuItem asChild variant="destructive" onSelect={() => onAction({ kind: "remove", entry })}><button type="button" className="w-full enabled:cursor-pointer">Remove</button></DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </TableCell>
            </TableRow>
            <Dialog open={open} onOpenChange={open => { if (!phase) setOpen(open) }}>
                {settings && <DialogContent showCloseButton={!phase} className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0">
                    <DialogHeader className="shrink-0 border-b px-5 py-5 pr-16">
                        <DialogTitle>Claim USDC</DialogTitle>
                        <DialogDescription>{entry.label || <ExtendedAddress address={entry.address} />}</DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 overflow-y-auto"><ClaimContent settings={settings} state={state} recipient={entry.address as Address} embedded onBusyChange={onBusyChange} /></div>
                    <p className="shrink-0 border-t px-5 py-3 text-xs leading-5 text-muted-foreground">Claims require ETH on Base for gas.</p>
                </DialogContent>}
            </Dialog>
        </>
    )
}
