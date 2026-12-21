export class ClaimError extends Error {
    constructor(public kind: "unavailable" | "empty" | "wallet-changed", message: string) {
        super(message)
        this.name = "ClaimError"
    }
}

// Wallet providers nest EIP-1193 errors differently. Do not expose raw provider
// messages: they can include RPC URLs, long calldata, or internal configuration.
export function claimErrorMessage(error: unknown): string {
    return describeClaimError(error).message
}

export function describeClaimError(error: unknown): { reason: string; message: string } {
    const seen = new Set<unknown>()
    let cause = error
    let reverted = false
    while (cause && typeof cause === "object" && !seen.has(cause)) {
        seen.add(cause)
        if (cause instanceof ClaimError) return { reason: cause.kind, message: cause.message }
        const item = cause as { code?: number; name?: string; message?: string; data?: { errorName?: string }; cause?: unknown }
        if (item.code === 4001 || item.name === "UserRejectedRequestError") return { reason: "user_rejected", message: "Request declined in your wallet. You can try again." }
        if (item.name === "InsufficientFundsError" || /insufficient funds/i.test(item.message ?? "")) return { reason: "insufficient_gas", message: "You need more ETH on Base to pay for gas. Add ETH, then try again." }
        if (item.data?.errorName === "ZeroAmount" || item.data?.errorName === "InsufficientLocked") return { reason: "balance_changed", message: "Your available balance changed. Refresh it before claiming again." }
        // Keep the revert classification even when its nested ABI error is unknown.
        if (item.name === "ContractFunctionRevertedError") reverted = true
        cause = item.cause
    }
    return reverted
        ? { reason: "reverted", message: "The claim reverted. Refresh your balance and try again." }
        : { reason: "unreachable", message: "Could not reach Base or your wallet. Check your connection and try again." }
}
