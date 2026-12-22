import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getEvmConfig, useEvmStore } from "@layerswap/wallet-evm/base"
import { getAccount, getConnections, getWalletClient, switchChain } from "wagmi/actions"
import { isAddressEqual, type Address, type PublicClient } from "viem"
import { claimedAmount, readClaimBalance, submitClaim, verifyVault } from "@/lib/vaultatory/client"
import { BASE_CHAIN_ID, USDC_ADDRESS, formatUsdc } from "@/lib/vaultatory/contract"
import { claimErrorMessage, describeClaimError } from "@/lib/vaultatory/errors"
import { telemetry } from "@/lib/telemetry"
import { claimKey, clearPending, loadPending, savePending } from "@/lib/vaultatory/pending"
import type { ClaimSettings } from "@/lib/vaultatory/settings"
import { useClaimTransactionStore, type ClaimTransaction } from "@/stores/claimTransactionStore"
import { toast } from "@/components/ui/use-toast"

function useClaimConnection(recipient?: Address) {
    const status = useEvmStore(state => state.wagmiAccount.status)
    const wallet = useEvmStore(({ connections, wagmiAccount }) => {
        if (recipient) {
            return connections.find(item => item.accounts.some(address => isAddressEqual(address, recipient)))
        }
        return connections.find(item =>
            item.connector.id === wagmiAccount.connectorId && item.accounts[0] === wagmiAccount.address
        )
    })
    return {
        address: wallet && (recipient ?? wallet.accounts[0]),
        chainId: wallet?.chainId,
        connector: wallet?.connector,
        status: recipient && !wallet ? "disconnected" : status,
    }
}

export function useVaultatoryClaim(settings: ClaimSettings | null, client: PublicClient, recipient?: Address) {
    const connection = useClaimConnection(recipient)
    const account = connection.address
    const balanceAccount = recipient ?? account
    const vault = settings?.vault
    const key = vault && balanceAccount ? claimKey(vault, balanceAccount) : ""
    const queryClient = useQueryClient()
    const [phase, setPhase] = useState<"checking" | "signing" | "switching" | null>(null)
    const busy = useRef(false)
    const mounted = useRef(true)
    useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
    const [problem, setProblem] = useState<{ key: string; text: string } | null>(null)
    useEffect(() => { setProblem(null) }, [key])
    const restoredTransaction = useMemo<ClaimTransaction | null>(() => {
        const pending = vault && balanceAccount ? loadPending(vault, balanceAccount) : null
        return pending ? { ...pending, status: "pending" } : null
    }, [vault, balanceAccount])
    const transaction = useClaimTransactionStore(state => state.transactions[key] ?? restoredTransaction)
    const setTransaction = useClaimTransactionStore(state => state.setTransaction)
    const [storageWarning, setStorageWarning] = useState(false)

    function updateTransaction(next: ClaimTransaction) {
        if (next.status === "pending") {
            setStorageWarning(!savePending(next))
        } else {
            clearPending(next.vault, next.account)
        }
        setTransaction(next)
    }

    const receipt = useQuery({
        queryKey: ["vaultatory-receipt", BASE_CHAIN_ID, transaction?.hash],
        enabled: transaction?.status === "pending", staleTime: Infinity, retry: false,
        queryFn: async () => {
            const pending = transaction!
            const finish = telemetry.startOperation("claim_confirmation", { transaction_hash: pending.hash })
            const receipt = await client.waitForTransactionReceipt({
                hash: pending.hash, confirmations: 1, timeout: 120_000,
                onReplaced: ({ reason, transaction: replacement }) => {
                    if (reason === "cancelled") finish("rejected", { reason_code: "cancelled" })
                    updateTransaction({ ...pending, hash: replacement.hash, status: reason === "cancelled" ? "cancelled" : "pending" })
                },
            }).catch(error => {
                finish("failed", { reason_code: "not_confirmed" })
                throw error
            })
            const current = useClaimTransactionStore.getState().transactions[key] ?? pending
            if (current?.status !== "pending" || current.hash !== pending.hash) return null
            const amount = claimedAmount(receipt, pending.vault, pending.account)
            const status = receipt.status === "reverted" ? "reverted" : amount === null ? "unverified" : "confirmed"
            finish(status === "confirmed" ? "succeeded" : "failed", { reason_code: status === "confirmed" ? undefined : status })
            updateTransaction({
                ...pending, hash: receipt.transactionHash,
                status,
                amount: amount ?? undefined,
            })
            if (receipt.status === "success" && amount !== null) toast({ title: "USDC claimed", description: `${formatUsdc(amount)} USDC sent on Base.` })
            void queryClient.invalidateQueries({ queryKey: ["vaultatory-balance", BASE_CHAIN_ID, pending.vault] })
            return receipt
        },
    })

    const verification = useVaultVerification(client, settings)
    const balance = useQuery({
        queryKey: ["vaultatory-balance", BASE_CHAIN_ID, vault, USDC_ADDRESS, balanceAccount],
        queryFn: () => readClaimBalance(client, vault!, balanceAccount!),
        enabled: !!balanceAccount && verification.isSuccess,
        refetchInterval: 15_000, refetchIntervalInBackground: false,
        refetchOnWindowFocus: "always", staleTime: 0, retry: 1,
    })
    const claimable = !!account && connection.status === "connected" && verification.isSuccess && balance.isSuccess && balance.data > 0n && !phase && transaction?.status !== "pending"
    const canClaim = claimable && !balance.isFetching
    const reloading = claimable && balance.isFetching
    const refresh = async () => {
        setProblem(null)
        if (!settings) return
        const result = await verification.refetch()
        if (result.isSuccess && balanceAccount) await balance.refetch()
    }

    const claim = async () => {
        if (!settings || !account || busy.current || !canClaim || connection.chainId !== BASE_CHAIN_ID) return
        busy.current = true
        setPhase("checking")
        setProblem(null)
        const connectorId = connection.connector?.uid
        const finish = telemetry.startOperation("claim_submit", { wallet: connection.connector?.name })
        try {
            const config = getEvmConfig()
            const walletClient = await getWalletClient(config, { connector: connection.connector, account, chainId: BASE_CHAIN_ID })
            const hash = await submitClaim({
                client, wallet: walletClient, vault: settings.vault, account,
                isCurrent: () => {
                    const activeConnection = getAccount(config)
                    const claimConnection = getConnections(config).find(item => item.connector.uid === connectorId)
                    if (!mounted.current || activeConnection.status !== "connected") {
                        return false
                    }
                    if (claimConnection?.chainId !== BASE_CHAIN_ID
                        || !claimConnection.accounts.some(address => isAddressEqual(address, account))) {
                        return false
                    }
                    if (recipient) {
                        return true
                    }
                    return activeConnection.chainId === BASE_CHAIN_ID
                        && activeConnection.connector?.uid === connectorId
                        && !!activeConnection.address && isAddressEqual(activeConnection.address, account)
                },
                onSigning: () => setPhase("signing"),
            })
            finish("succeeded", { transaction_hash: hash })
            updateTransaction({ version: 1, chainId: BASE_CHAIN_ID, vault: settings.vault, token: USDC_ADDRESS, account, hash, status: "pending" })
        } catch (error) {
            const { reason, message } = describeClaimError(error)
            finish(reason === "user_rejected" ? "rejected" : "failed", { reason_code: reason })
            setProblem({ key, text: message })
            void balance.refetch()
        } finally {
            busy.current = false
            setPhase(null)
        }
    }

    const switchToBase = async () => {
        if (busy.current) return
        busy.current = true
        setPhase("switching")
        setProblem(null)
        try { await switchChain(getEvmConfig(), { connector: connection.connector, chainId: BASE_CHAIN_ID }) }
        catch (error) { setProblem({ key, text: claimErrorMessage(error) }) }
        finally { busy.current = false; setPhase(null) }
    }

    return {
        connection, balance, verification, phase, canClaim, reloading, transaction, storageWarning,
        trackingError: receipt.isError ? "Confirmation is taking longer than expected. Check the transaction on BaseScan or retry checking." : null,
        retryTracking: () => receipt.refetch(),
        error: problem?.key === key ? problem.text : null,
        refresh, claim, switchToBase,
    }
}

export function useVaultVerification(client: PublicClient, settings: ClaimSettings | null) {
    return useQuery({
        queryKey: ["vaultatory-verification", BASE_CHAIN_ID, settings?.vault, USDC_ADDRESS, settings?.rpcUrl],
        queryFn: () => verifyVault(client, settings!.vault), enabled: !!settings,
        staleTime: 30_000, retry: 1, refetchOnWindowFocus: "always",
    })
}
