import { getAddress, isAddress, zeroAddress, type Address } from "viem"

export interface ClaimSettings {
    vault: Address
    rpcUrl: string
    // Only WalletConnect needs this; public reads and injected wallets do not.
    projectId?: string
}

export function readClaimSettings(values: {
    vault?: string
    rpcUrl?: string
    projectId?: string
}): ClaimSettings | null {
    const vault = values.vault?.trim()
    const rpcUrl = values.rpcUrl?.trim()
    const projectId = values.projectId?.trim()
    if (!vault || !isAddress(vault) || vault.toLowerCase() === zeroAddress || !rpcUrl) return null
    try {
        const url = new URL(rpcUrl)
        const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        if ((url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) || url.username || url.password) return null
        return { vault: getAddress(vault), rpcUrl, projectId: projectId || undefined }
    } catch {
        return null
    }
}

export const claimSettings = readClaimSettings({
    vault: process.env.NEXT_PUBLIC_VAULTATORY_ADDRESS,
    rpcUrl: process.env.NEXT_PUBLIC_BASE_RPC_URL,
    projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
})
