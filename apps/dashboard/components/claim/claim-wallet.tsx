import { useEffect, useState } from "react"
import { useConnect, useConnection, useConnections, useConnectors, useDisconnect, type Connector } from "wagmi"
import { formatUnits, type Address, type PublicClient } from "viem"
import { Button, RefreshButton } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ExtendedAddress } from "@/components/extended-address"
import { PendingFeeAmount } from "@/components/earnings/pending-fee-amount"
import { Skeleton } from "@/components/ui/skeleton"
import { useVaultatoryClaim } from "@/hooks/useVaultatoryClaim"
import { usePendingFees } from "@/hooks/usePendingFees"
import { BASE_CHAIN_ID, formatUsdc } from "@/lib/vaultatory/contract"
import { claimErrorMessage } from "@/lib/vaultatory/errors"
import type { ClaimSettings } from "@/lib/vaultatory/settings"
import { ClaimShell } from "./claim-shell"

export function WalletPicker({ disabled = false, className }: { disabled?: boolean; className?: string }) {
    const connection = useConnection()
    const connections = useConnections()
    const { mutateAsync: connect, isPending: connecting, error: connectError, reset } = useConnect()
    const { mutate: disconnect, isPending: disconnecting, error: disconnectError, reset: resetDisconnect } = useDisconnect()
    const connectors = useConnectors()
    const [open, setOpen] = useState(false)
    const accounts = connections.flatMap(item => item.accounts)
    const reconnecting = connection.status === "reconnecting" || connection.status === "connecting"
    const busy = disabled || connecting || disconnecting || reconnecting
    const available = connectors.filter(connector => !connections.some(item => item.connector.uid === connector.uid))
    const error = connectError || disconnectError
    const singleAddress = accounts.length === 1 ? accounts[0] : undefined
    const renderTrigger = (label: string) => (
        <DialogTrigger asChild>
            <Button className={className} disabled={disabled || reconnecting} aria-label={singleAddress}>{label}</Button>
        </DialogTrigger>
    )

    async function connectWallet(connector: Connector) {
        // WalletConnect opens its own modal; release this dialog's focus trap first.
        if (connector.id === "walletConnect") setOpen(false)
        try { await connect({ connector }); setOpen(false) }
        catch { setOpen(true) }
    }

    return (
        <Dialog open={open} onOpenChange={open => {
            if (!open && (connecting || disconnecting)) return
            setOpen(open)
            if (open) { reset(); resetDisconnect() }
        }}>
            {singleAddress
                ? <ExtendedAddress address={singleAddress} renderTrigger={renderTrigger} />
                : renderTrigger(accounts.length > 1 ? "Connected wallets" : "Connect wallet")}
            <DialogContent showCloseButton={!connecting && !disconnecting}>
                <DialogHeader>
                    <DialogTitle>{connections.length ? "Connected wallets" : "Connect wallet"}</DialogTitle>
                    <DialogDescription>{connections.length ? "Manage your connected wallets." : "Connect the wallet that receives your fee allocations."}</DialogDescription>
                </DialogHeader>
                {connections.length > 0 && (
                    <div className="max-h-72 divide-y overflow-y-auto">
                        {connections.map(item => (
                            <div key={item.connector.uid} className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                                <div className="min-w-0 space-y-1">
                                    <p className="truncate font-medium">{item.connector.name}</p>
                                    <ul className="space-y-2" aria-label={`${item.connector.name} addresses`}>
                                        {item.accounts.map(address => <li key={address} className="text-sm text-muted-foreground"><ExtendedAddress address={address} /></li>)}
                                    </ul>
                                </div>
                                <Button variant="destructive" size="sm" disabled={busy} aria-label={`Disconnect ${item.connector.name}`} onClick={() => disconnect({ connector: item.connector })}>Disconnect</Button>
                            </div>
                        ))}
                    </div>
                )}
                {(available.length > 0 || connections.length === 0) && (
                    <div className="grid gap-2">
                        {connections.length > 0 && <h3 className="text-sm text-muted-foreground">Connect another wallet</h3>}
                        {available.map(connector => (
                            <Button key={connector.uid} variant="outline" className="h-12 justify-start px-4" disabled={busy} onClick={() => void connectWallet(connector)}>
                                {connector.name}{connector.id === "walletConnect" ? " · Mobile or QR code" : ""}
                            </Button>
                        ))}
                        {available.length === 0 && <p className="text-sm leading-6 text-muted-foreground">No browser wallet detected. Open this page in your wallet’s browser or use a browser with a wallet installed to claim.</p>}
                    </div>
                )}
                {connecting && <p role="status" className="text-sm text-muted-foreground">Continue in your wallet…</p>}
                {error && <p role="alert" className="text-sm text-destructive">{claimErrorMessage(error)}</p>}
            </DialogContent>
        </Dialog>
    )
}

type ClaimWalletProps = {
    settings: ClaimSettings; client: PublicClient
    recipient?: Address; embedded?: boolean; onBusyChange?: (busy: boolean) => void
}

export function ClaimWallet({ client, ...props }: ClaimWalletProps) {
    const state = useVaultatoryClaim(props.settings, client, props.recipient)
    return <ClaimContent {...props} state={state} />
}

export function ClaimContent({ settings, state, recipient, embedded = false, onBusyChange }: Omit<ClaimWalletProps, "client"> & { state: ReturnType<typeof useVaultatoryClaim> }) {
    const { connection, balance, verification, transaction, phase, canClaim } = state
    useEffect(() => {
        onBusyChange?.(!!phase)
        return () => onBusyChange?.(false)
    }, [phase, onBusyChange])
    const account = connection.address
    const target = recipient ?? account
    const pendingFees = usePendingFees(!embedded && account && connection.status === "connected" ? [account] : [])
    const pendingAmount = account && !pendingFees.error ? pendingFees.data?.[account.toLowerCase()] : undefined
    const pending = transaction?.status === "pending"
    const wrongChain = !!account && connection.chainId !== BASE_CHAIN_ID
    const readError = verification.error || balance.error
    const loading = verification.isPending || (!!target && balance.isPending && !verification.isError)
    const content = (
        <>
            <section aria-label="Available fees" className={embedded ? undefined : "overflow-hidden rounded-3xl border bg-card"}>
                <div className="p-5 sm:p-7">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-sm text-muted-foreground">Available to claim</h2>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />Base
                        </span>
                    </div>
                    <div className="mt-4 min-h-12" aria-live="polite" aria-atomic="true">
                        {!target ? (
                            <p className="text-lg font-medium">Connect to see your balance</p>
                        ) : loading ? (
                            <div role="status"><Skeleton className="h-10 w-52" /><span className="sr-only">Loading your balance</span></div>
                        ) : readError ? (
                            <p className="text-lg font-medium">Balance unavailable</p>
                        ) : balance.data !== undefined ? (
                            <p title={`${formatUnits(balance.data, 6)} USDC`} className="break-all text-3xl font-medium tracking-tight tabular-nums sm:text-4xl">
                                {formatUsdc(balance.data)} <span className="text-base font-normal tracking-normal text-muted-foreground">USDC</span>
                            </p>
                        ) : null}
                    </div>
                    {target && (
                        <dl className="mt-6 space-y-3 border-t pt-5 text-sm">
                            {!embedded && connection.status === "connected" && <div className="flex justify-between gap-3">
                                <dt className="text-muted-foreground">Pending distribution</dt>
                                <dd className="tabular-nums" aria-live="polite"><PendingFeeAmount amount={pendingAmount} loading={pendingFees.isLoading} showUnit /></dd>
                            </div>}
                            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">{recipient ? "Recipient" : "Connected wallet"}</dt><dd><a href={`https://basescan.org/address/${target}`} target="_blank" rel="noopener noreferrer" className="underline decoration-border underline-offset-4 hover:decoration-current"><ExtendedAddress address={target} /><span className="sr-only"> (opens BaseScan)</span></a></dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Receive on</dt><dd>Base · USDC</dd></div>
                        </dl>
                    )}
                    <div className="mt-6 space-y-3">
                        {!account ? (
                            <WalletPicker className="h-11 w-full" disabled={verification.isError} />
                        ) : wrongChain && !pending ? (
                            <Button className="h-11 w-full" disabled={!!phase} onClick={() => void state.switchToBase()}>{phase === "switching" ? "Switching network…" : "Switch to Base"}</Button>
                        ) : (
                            <Button className="h-11 w-full" disabled={!canClaim || wrongChain} onClick={() => void state.claim()}>
                                {phase === "checking" ? "Checking claim…" : phase === "signing" ? "Confirm in wallet…" : pending ? "Claim pending…" : "Claim all"}
                            </Button>
                        )}
                        {recipient && !account && <p role="status" className="text-center text-sm text-muted-foreground">Connect <ExtendedAddress address={recipient} /> to claim this address’s allocation.</p>}
                        {target && balance.isSuccess && balance.data === 0n && !readError && <p className="text-center text-sm text-muted-foreground">No fees available to claim.</p>}
                        {wrongChain && !pending && <p className="text-center text-sm text-muted-foreground">Switch your wallet to Base to claim your fees.</p>}
                        {account && <p className="text-center text-xs leading-5 text-muted-foreground">{recipient ? "The full available balance goes to this recipient." : "Your full available balance goes to the connected wallet."}</p>}
                    </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs sm:px-7">
                    <a href={`https://basescan.org/address/${settings.vault}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">View vault on BaseScan</a>
                    <RefreshButton refreshing={!loading && (balance.isFetching || verification.isFetching || pendingFees.isValidating)} disabled={loading || !!phase} aria-label="Refresh balance" onClick={() => { void state.refresh(); void pendingFees.mutate() }} />
                </div>
            </section>
        </>
    )

    const feedback = (
        <>
            {(readError || state.error) && <div role="alert" className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm leading-6">{state.error || claimErrorMessage(readError)}</div>}

            {transaction && (
                <section aria-label="Claim transaction" aria-live="polite" className="mt-4 rounded-2xl border p-5 text-sm leading-6">
                    <h2 className="font-medium">
                        {transaction.status === "confirmed" ? "Fees claimed" : transaction.status === "reverted" ? "Claim reverted" : transaction.status === "cancelled" ? "Transaction cancelled" : transaction.status === "unverified" ? "Check your transaction" : "Claim submitted"}
                    </h2>
                    <p className="mt-1 text-muted-foreground">
                        {transaction.status === "confirmed" && transaction.amount !== undefined ? <>{formatUsdc(transaction.amount)} USDC was sent to <ExtendedAddress address={transaction.account} /> on Base.</>
                            : transaction.status === "reverted" ? "The transaction reverted. Refresh your balance before trying again."
                            : transaction.status === "cancelled" ? "Your wallet cancelled the transaction. You can start another claim."
                            : transaction.status === "unverified" ? "The transaction completed, but a claim could not be verified. Check it on BaseScan and refresh your balance."
                            : state.trackingError || "Waiting for confirmation on Base. You can keep this page open to follow its progress."}
                    </p>
                    <a className="mt-2 inline-block underline underline-offset-4" href={`https://basescan.org/tx/${transaction.hash}`} target="_blank" rel="noopener noreferrer">View transaction on BaseScan</a>
                    {state.trackingError && <Button variant="outline" size="sm" className="mt-3 block" onClick={state.retryTracking}>Check confirmation again</Button>}
                    {pending && state.storageWarning && <p className="mt-2 text-muted-foreground">Your browser could not save this transaction. Keep its BaseScan link before closing the page.</p>}
                </section>
            )}
        </>
    )
    return embedded
        ? <><div className="mx-5">{feedback}</div>{content}</>
        : <ClaimShell wallet={<WalletPicker disabled={!!phase} />}>{content}{feedback}</ClaimShell>
}
