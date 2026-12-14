import { useState } from "react"
import { useConnect, useConnectors, useDisconnect } from "wagmi"
import type { PublicClient } from "viem"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useVaultatoryClaim } from "@/hooks/useVaultatoryClaim"
import { BASE_CHAIN_ID, formatUsdc, shortAddress } from "@/lib/vaultatory/contract"
import { claimErrorMessage } from "@/lib/vaultatory/errors"
import type { ClaimSettings } from "@/lib/vaultatory/settings"
import { ClaimShell } from "./claim-shell"

export function ClaimWallet({ settings, client }: { settings: ClaimSettings; client: PublicClient }) {
    const state = useVaultatoryClaim(settings, client)
    const { connection, balance, verification, transaction, phase } = state
    const { mutateAsync: connect, isPending: connecting, error: connectError, reset } = useConnect()
    const { mutate: disconnect, isPending: disconnecting } = useDisconnect()
    const connectors = useConnectors()
    const [walletOpen, setWalletOpen] = useState(false)
    const account = connection.address
    const reconnecting = connection.status === "reconnecting" || connection.status === "connecting"
    const pending = transaction?.status === "pending"
    const busy = !!phase || pending
    const wrongChain = !!account && connection.chainId !== BASE_CHAIN_ID
    const readError = verification.error || balance.error
    const loading = verification.isPending || (!!account && balance.isPending && !verification.isError) || state.restoring
    const canClaim = !!account && verification.isSuccess && balance.isSuccess && balance.data > 0n && !busy && !state.restoring

    const connectDialog = (
        <Dialog open={walletOpen} onOpenChange={open => { setWalletOpen(open); if (open) reset() }}>
            <DialogTrigger asChild>
                <Button variant="outline" disabled={!!phase || reconnecting}>
                    {reconnecting ? "Reconnecting…" : account ? shortAddress(account) : "Connect wallet"}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{account ? "Connected wallet" : "Connect wallet"}</DialogTitle>
                    <DialogDescription>{account ? "Claims are paid to this wallet on Base." : "Connect the wallet that receives your fee allocations."}</DialogDescription>
                </DialogHeader>
                {account ? (
                    <div className="space-y-4">
                        <p className="break-all font-mono text-sm">{account}</p>
                        <Button variant="outline" className="w-full" disabled={disconnecting || !!phase} onClick={() => { disconnect({}); setWalletOpen(false) }}>Disconnect wallet</Button>
                    </div>
                ) : (
                    <div className="grid gap-2">
                        {connectors.map(connector => (
                            <Button key={connector.uid} variant="outline" className="h-12 justify-start px-4" disabled={connecting} onClick={async () => {
                                // WalletConnect owns its QR/mobile dialog; close the Radix focus
                                // trap before opening it so both modals cannot compete for focus.
                                if (connector.id === "walletConnect") setWalletOpen(false)
                                try { await connect({ connector }); setWalletOpen(false) }
                                catch { setWalletOpen(true) }
                            }}>
                                {connector.name}{connector.id === "walletConnect" ? " · Mobile or QR code" : ""}
                            </Button>
                        ))}
                        {connecting && <p role="status" className="text-sm text-muted-foreground">Continue in your wallet…</p>}
                        {connectError && <p role="alert" className="text-sm text-destructive">{claimErrorMessage(connectError)}</p>}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )

    return (
        <ClaimShell wallet={connectDialog}>
            <section aria-label="Available fees" className="overflow-hidden rounded-3xl border bg-card">
                <div className="p-5 sm:p-7">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-sm text-muted-foreground">Available to claim</h2>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />Base
                        </span>
                    </div>
                    <div className="mt-4 min-h-12" aria-live="polite" aria-atomic="true">
                        {!account ? (
                            <p className="text-lg font-medium">{reconnecting ? "Reconnecting your wallet…" : "Connect to see your balance"}</p>
                        ) : loading ? (
                            <div role="status"><Skeleton className="h-10 w-52" /><span className="sr-only">Loading your balance</span></div>
                        ) : readError ? (
                            <p className="text-lg font-medium">Balance unavailable</p>
                        ) : balance.data !== undefined ? (
                            <p className="break-all text-3xl font-medium tracking-tight tabular-nums sm:text-4xl">
                                {formatUsdc(balance.data)} <span className="text-base font-normal tracking-normal text-muted-foreground">USDC</span>
                            </p>
                        ) : null}
                    </div>
                    {account && (
                        <dl className="mt-6 space-y-3 border-t pt-5 text-sm">
                            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Connected wallet</dt><dd><a href={`https://basescan.org/address/${account}`} target="_blank" rel="noopener noreferrer" title={account} className="font-mono underline decoration-border underline-offset-4 hover:decoration-current">{shortAddress(account)}<span className="sr-only"> (opens BaseScan)</span></a></dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Receive on</dt><dd>Base · USDC</dd></div>
                        </dl>
                    )}
                    <div className="mt-6 space-y-3">
                        {!account ? (
                            <Button className="h-11 w-full" disabled={reconnecting || verification.isError} onClick={() => { reset(); setWalletOpen(true) }}>Connect wallet</Button>
                        ) : wrongChain && !pending ? (
                            <Button className="h-11 w-full" disabled={!!phase || state.restoring} onClick={() => void state.switchToBase()}>{phase === "switching" ? "Switching network…" : "Switch to Base"}</Button>
                        ) : (
                            <Button className="h-11 w-full" disabled={!canClaim || wrongChain} onClick={() => void state.claim()}>
                                {phase === "checking" ? "Checking claim…" : phase === "signing" ? "Confirm in wallet…" : pending ? "Claim pending…" : "Claim all"}
                            </Button>
                        )}
                        {account && balance.isSuccess && balance.data === 0n && !readError && <p className="text-center text-sm text-muted-foreground">No fees available to claim.</p>}
                        {wrongChain && !pending && <p className="text-center text-sm text-muted-foreground">Switch your wallet to Base to claim your fees.</p>}
                        {account && <p className="text-center text-xs leading-5 text-muted-foreground">Your full available balance goes to the connected wallet.</p>}
                    </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs sm:px-7">
                    <a href={`https://basescan.org/address/${settings.vault}`} target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">View vault on BaseScan</a>
                    <Button variant="ghost" size="xs" disabled={balance.isFetching || verification.isFetching || !!phase} onClick={() => void state.refresh()}>{balance.isFetching || verification.isFetching ? "Refreshing…" : "Refresh"}</Button>
                </div>
            </section>

            {(readError || state.error) && <div role="alert" className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm leading-6">{state.error || claimErrorMessage(readError)}</div>}

            {transaction && (
                <section aria-label="Claim transaction" aria-live="polite" className="mt-4 rounded-2xl border p-5 text-sm leading-6">
                    <h2 className="font-medium">
                        {transaction.status === "confirmed" ? "Fees claimed" : transaction.status === "reverted" ? "Claim reverted" : transaction.status === "cancelled" ? "Transaction cancelled" : transaction.status === "unverified" ? "Check your transaction" : "Claim submitted"}
                    </h2>
                    <p className="mt-1 text-muted-foreground">
                        {transaction.status === "confirmed" && transaction.amount !== undefined ? `${formatUsdc(transaction.amount)} USDC was sent to ${shortAddress(transaction.account)} on Base.`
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
        </ClaimShell>
    )
}
