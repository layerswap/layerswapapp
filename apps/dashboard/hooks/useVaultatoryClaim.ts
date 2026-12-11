import { useCallback, useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useConfig, useConnection } from "wagmi"
import { getConnection, getWalletClient, switchChain } from "wagmi/actions"
import { isAddressEqual, type PublicClient } from "viem"
import { claimedAmount, readClaimBalance, submitClaim, verifyVault } from "@/lib/vaultatory/client"
import { BASE_CHAIN_ID, USDC_ADDRESS } from "@/lib/vaultatory/contract"
import { claimErrorMessage } from "@/lib/vaultatory/errors"
import { claimKey, clearPending, loadPending, savePending, type PendingClaim } from "@/lib/vaultatory/pending"
import type { ClaimSettings } from "@/lib/vaultatory/settings"

type Transaction = PendingClaim & {
    status: "pending" | "confirmed" | "reverted" | "cancelled" | "unverified"
    amount?: bigint
}

export function useVaultatoryClaim(settings: ClaimSettings, client: PublicClient) {
    const config = useConfig()
    const connection = useConnection()
    const account = connection.address
    const key = account ? claimKey(settings.vault, account) : ""
    const [transactions, setTransactions] = useState<Record<string, Transaction>>({})
    const transaction = transactions[key]
    const [restoredKey, setRestoredKey] = useState("")
    const [phase, setPhase] = useState<"checking" | "signing" | "switching" | null>(null)
    const busy = useRef(false)
    const pendingKeys = useRef(new Set<string>())
    const mounted = useRef(true)
    useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
    const [problem, setProblem] = useState<{ key: string; text: string } | null>(null)
    const [trackingProblem, setTrackingProblem] = useState<{ hash: string; text: string } | null>(null)
    const [trackingAttempt, setTrackingAttempt] = useState(0)
    const [storageWarning, setStorageWarning] = useState(false)

    const verification = useQuery({
        queryKey: ["vaultatory-verification", BASE_CHAIN_ID, settings.vault, USDC_ADDRESS, settings.rpcUrl],
        queryFn: () => verifyVault(client, settings.vault),
        staleTime: 30_000, retry: 1, refetchOnWindowFocus: "always",
    })
    const balance = useQuery({
        queryKey: ["vaultatory-balance", BASE_CHAIN_ID, settings.vault, USDC_ADDRESS, account],
        queryFn: () => readClaimBalance(client, settings.vault, account!),
        enabled: !!account && verification.isSuccess,
        refetchInterval: 15_000, refetchIntervalInBackground: false,
        refetchOnWindowFocus: "always", staleTime: 0, retry: 1,
    })
    const refetchBalance = balance.refetch

    useEffect(() => {
        if (account) {
            const pending = loadPending(settings.vault, account)
            if (pending) {
                pendingKeys.current.add(key)
                setTransactions(previous => ({ ...previous, [key]: { ...pending, status: "pending" } }))
            }
        }
        setRestoredKey(key)
        setProblem(null)
    }, [key, account, settings.vault])

    const updateTransaction = useCallback((next: Transaction) => {
        const nextKey = claimKey(next.vault, next.account)
        if (next.status === "pending") {
            pendingKeys.current.add(nextKey)
            setStorageWarning(!savePending(next))
        } else {
            pendingKeys.current.delete(nextKey)
            clearPending(next.vault, next.account)
        }
        setTransactions(previous => ({ ...previous, [nextKey]: next }))
    }, [])

    useEffect(() => {
        if (!transaction || transaction.status !== "pending") return
        let active = true
        let replaced = false
        setTrackingProblem(null)
        client.waitForTransactionReceipt({
            hash: transaction.hash, confirmations: 1, timeout: 120_000,
            onReplaced: ({ reason, transaction: replacement }) => {
                if (!active) return
                replaced = true
                updateTransaction({ ...transaction, hash: replacement.hash, status: reason === "cancelled" ? "cancelled" : "pending" })
            },
        }).then(receipt => {
            if (!active || replaced) return
            const amount = claimedAmount(receipt, transaction.vault, transaction.account)
            updateTransaction({
                ...transaction, hash: receipt.transactionHash,
                status: receipt.status === "reverted" ? "reverted" : amount === null ? "unverified" : "confirmed",
                amount: amount ?? undefined,
            })
            void refetchBalance()
        }).catch(() => {
            if (active && !replaced) setTrackingProblem({ hash: transaction.hash, text: "Confirmation is taking longer than expected. Check the transaction on BaseScan or retry checking." })
        })
        return () => { active = false }
    }, [transaction, client, trackingAttempt, updateTransaction, refetchBalance])

    const refresh = async () => {
        setProblem(null)
        const result = await verification.refetch()
        if (result.isSuccess && account) await balance.refetch()
    }

    const claim = async () => {
        if (busy.current || !account || restoredKey !== key || pendingKeys.current.has(key) || transaction?.status === "pending"
            || !verification.isSuccess || balance.isError || !balance.data || connection.chainId !== BASE_CHAIN_ID) return
        busy.current = true
        setPhase("checking")
        setProblem(null)
        const connectorId = connection.connector?.uid
        try {
            const wallet = await getWalletClient(config, { chainId: BASE_CHAIN_ID })
            const hash = await submitClaim({
                client, wallet, vault: settings.vault, account,
                isCurrent: () => {
                    const current = getConnection(config)
                    return mounted.current && !!current.address && current.status === "connected" && isAddressEqual(current.address, account)
                        && current.chainId === BASE_CHAIN_ID && current.connector?.uid === connectorId
                },
                onSigning: () => setPhase("signing"),
            })
            updateTransaction({ version: 1, chainId: BASE_CHAIN_ID, vault: settings.vault, token: USDC_ADDRESS, account, hash, status: "pending" })
        } catch (error) {
            setProblem({ key, text: claimErrorMessage(error) })
            void refetchBalance()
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
        try { await switchChain(config, { chainId: BASE_CHAIN_ID }) }
        catch (error) { setProblem({ key, text: claimErrorMessage(error) }) }
        finally { busy.current = false; setPhase(null) }
    }

    return {
        connection, balance, verification, phase, transaction, storageWarning,
        restoring: restoredKey !== key,
        error: problem?.key === key ? problem.text : null,
        trackingError: trackingProblem?.hash === transaction?.hash ? trackingProblem?.text : null,
        refresh, claim, switchToBase,
        retryTracking: () => setTrackingAttempt(value => value + 1),
    }
}
