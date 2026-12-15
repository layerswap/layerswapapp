import { create } from "zustand"
import { claimKey, type PendingClaim } from "@/lib/vaultatory/pending"

export type ClaimTransaction = PendingClaim & {
    status: "pending" | "confirmed" | "reverted" | "cancelled" | "unverified"
    amount?: bigint
}

type ClaimTransactionStore = {
    transactions: Record<string, ClaimTransaction>
    setTransaction: (transaction: ClaimTransaction) => void
}

export const useClaimTransactionStore = create<ClaimTransactionStore>(set => ({
    transactions: {},
    setTransaction: transaction => set(state => ({
        transactions: {
            ...state.transactions,
            [claimKey(transaction.vault, transaction.account)]: transaction,
        },
    })),
}))
