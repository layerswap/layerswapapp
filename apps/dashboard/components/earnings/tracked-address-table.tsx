import { useState } from "react"
import useSWR from "swr"
import { useIsFetching, useQueryClient } from "@tanstack/react-query"
import { useConnection, usePublicClient } from "wagmi"
import { formatUnits, type Address, type PublicClient } from "viem"
import { HugeiconsIcon } from "@hugeicons/react"
import { LinkSquare02Icon } from "@hugeicons/core-free-icons"
import { Button, RefreshButton } from "@/components/ui/button"
import { ExtendedAddress } from "@/components/extended-address"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { LoadingFallback } from "@/components/ui/loading-fallback"
import { Icons } from "@/components/icons"
import { ClaimContent, WalletPicker } from "@/components/claim/claim-wallet"
import { useVaultVerification, useVaultatoryClaim } from "@/hooks/useVaultatoryClaim"
import { usePendingFees } from "@/hooks/usePendingFees"
import { apiClient, TRACKED_ADDRESS_LIMIT, type TrackedAddress } from "@/lib/layerSwapApiClient"
import { BASE_CHAIN_ID, formatUsdc } from "@/lib/vaultatory/contract"
import { claimSettings as settings } from "@/lib/vaultatory/settings"
import { AddressDialog, type AddressAction } from "./address-dialog"
import { PendingFeeAmount } from "./pending-fee-amount"

export function TrackedAddressTable() {
    const { data, error, isLoading, isValidating, mutate } = useSWR("/tracked-addresses", () => apiClient.GetTrackedAddressesAsync())
    const entries = data?.data ?? []
    const pendingFees = usePendingFees(entries.map(entry => entry.address))
    const problem = data?.error?.message || error?.response?.data?.error?.message || (error && "Couldn’t load your watchlist. Use Refresh to try again.")
    const [action, setAction] = useState<AddressAction | null>(null)
    const [claimBusy, setClaimBusy] = useState(false)
    const { status } = useConnection()
    const client = usePublicClient({ chainId: BASE_CHAIN_ID })!
    const queryClient = useQueryClient()
    const verification = useVaultVerification(client, settings)
    const fetchingBalances = useIsFetching({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings?.vault] }) > 0
    const loadingBalances = useIsFetching({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings?.vault], predicate: query => query.state.data === undefined }) > 0
    const loading = isLoading || verification.isLoading || loadingBalances || status === "connecting" || status === "reconnecting"
    return (
        <section aria-labelledby="tracked-addresses-heading" className="overflow-hidden rounded-3xl border bg-card">
            <div className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                <h2 id="tracked-addresses-heading" className="font-medium">Tracked addresses
                    {!isLoading && !problem && <span className="ml-3 text-sm font-normal tabular-nums text-muted-foreground">{entries.length} / {TRACKED_ADDRESS_LIMIT}</span>}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                    <RefreshButton refreshing={!loading && (isValidating || fetchingBalances || verification.isFetching || pendingFees.isValidating)} disabled={loading} aria-label="Refresh balances" onClick={() => { void mutate(); void pendingFees.mutate(); if (settings) { void verification.refetch(); void queryClient.invalidateQueries({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings.vault] }) } }} />
                    {settings && <WalletPicker disabled={loading || claimBusy} />}
                </div>
            </div>
            <LoadingFallback isLoading={isLoading} className="h-56">
                {problem ? <p role="alert" className="p-8 text-center text-sm text-muted-foreground">{problem}</p> : entries.length ? (
                    <Table className="min-w-[900px]">
                        <caption className="sr-only">Pending and claimable USDC per tracked address</caption>
                        <TableHeader className="bg-muted/40">
                            <TableRow>
                                <TableHead className="w-[22%] pl-5">Label</TableHead>
                                <TableHead className="w-1/4">Address</TableHead>
                                <TableHead><span className="sr-only">Explorer</span></TableHead>
                                <TableHead className="text-right">Pending USDC</TableHead>
                                <TableHead className="text-right">Claimable USDC</TableHead>
                                <TableHead className="w-60 pr-5 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>{entries.map(entry => <TrackedAddressRow key={entry.id} entry={entry} client={client} busy={claimBusy} onAction={setAction} onBusyChange={setClaimBusy}
                            pendingAmount={pendingFees.error ? undefined : pendingFees.data?.[entry.address.toLowerCase()]} pendingLoading={pendingFees.isLoading} />)}</TableBody>
                    </Table>
                ) : <p className="px-6 py-14 text-center text-sm text-muted-foreground">Add an EVM address to see its pending and claimable USDC.</p>}
            </LoadingFallback>
            <div className="flex flex-col gap-4 border-t bg-muted/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex max-w-2xl items-start gap-2 text-sm leading-6 text-muted-foreground">
                    <Icons.info className="mt-1 size-4 shrink-0" aria-hidden="true" />
                    <span>Pending fees become claimable on Base after distribution.</span>
                </p>
                <Button variant="outline" className="self-end sm:self-auto" onClick={() => setAction({ kind: "add", entry: null })} disabled={isLoading || !!problem || entries.length >= TRACKED_ADDRESS_LIMIT}><Icons.add />Add address</Button>
            </div>
            {action && <AddressDialog action={action} onClose={() => setAction(null)} onSaved={() => { setAction(null); void mutate() }} />}
            {verification.isError && <p role="alert" className="border-t px-5 py-3 text-sm text-destructive">Couldn’t read balances on Base. Use Refresh to try again.</p>}
        </section>
    )
}

function TrackedAddressRow({ entry, client, busy, onAction, onBusyChange, pendingAmount, pendingLoading }: {
    entry: TrackedAddress; client: PublicClient; busy: boolean
    pendingAmount?: bigint; pendingLoading: boolean
    onAction: (action: AddressAction) => void; onBusyChange: (busy: boolean) => void
}) {
    const [open, setOpen] = useState(false)
    const state = useVaultatoryClaim(settings, client, entry.address as Address)
    const { balance, verification, transaction, connection, phase, canClaim } = state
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
                    <PendingFeeAmount amount={pendingAmount} loading={pendingLoading} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                    {settings && balance.isPending && !verification.isError ? <Skeleton className="ml-auto h-5 w-24" /> : amount === undefined ? <span className="text-muted-foreground">Unavailable</span> : <span title={`${formatUnits(amount, 6)} USDC`}>{formatUsdc(amount)}</span>}
                </TableCell>
                <TableCell className="pr-5">
                    <div className="flex items-center justify-end gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button type="button" size="sm" variant="outline" aria-disabled={!canOpen} className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50" onClick={() => { if (canOpen) setOpen(true) }}>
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
