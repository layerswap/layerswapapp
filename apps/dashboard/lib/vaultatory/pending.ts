import { isAddressEqual, isHash, type Address, type Hash } from "viem"
import { BASE_CHAIN_ID, USDC_ADDRESS } from "./contract"

export interface PendingClaim {
    version: 1
    chainId: typeof BASE_CHAIN_ID
    vault: Address
    token: Address
    account: Address
    hash: Hash
}

export function claimKey(vault: Address, account: Address): string {
    return `vaultatory:1:${BASE_CHAIN_ID}:${vault}:${USDC_ADDRESS}:${account}`.toLowerCase()
}

export function loadPending(vault: Address, account: Address): PendingClaim | null {
    try {
        const value = JSON.parse(sessionStorage.getItem(claimKey(vault, account)) ?? "null") as PendingClaim | null
        if (!value || value.version !== 1 || value.chainId !== BASE_CHAIN_ID || !isHash(value.hash)
            || !isAddressEqual(value.vault, vault) || !isAddressEqual(value.token, USDC_ADDRESS) || !isAddressEqual(value.account, account)) return null
        return value
    } catch { return null }
}

export function savePending(pending: PendingClaim): boolean {
    try {
        sessionStorage.setItem(claimKey(pending.vault, pending.account), JSON.stringify(pending))
        return true
    } catch { return false }
}

export function clearPending(vault: Address, account: Address) {
    try { sessionStorage.removeItem(claimKey(vault, account)) } catch { /* Tracking can continue in memory when storage is unavailable. */ }
}
