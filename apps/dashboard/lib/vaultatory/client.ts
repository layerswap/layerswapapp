import { createPublicClient, decodeEventLog, http, isAddressEqual, keccak256, type Address, type Chain, type HttpTransport, type PublicClient, type TransactionReceipt, type WalletClient } from "viem"
import { base } from "viem/chains"
import { BASE_CHAIN_ID, USDC_ADDRESS, USDC_DECIMALS, VAULTATORY_RUNTIME_HASH, decimalsAbi, vaultatoryAbi } from "./contract"
import { ClaimError } from "./errors"
import { claimSettings } from "./settings"

// Earnings can read tracked balances before Layerswap Connect has initialized a wallet.
export const claimPublicClient = createPublicClient<HttpTransport, Chain>({
    chain: base,
    transport: http(claimSettings?.rpcUrl, { timeout: 15_000, retryCount: 1 }),
})

export async function verifyVault(client: PublicClient, vault: Address): Promise<true> {
    const [chainId, code, decimals] = await Promise.all([
        client.getChainId(),
        client.getCode({ address: vault }),
        client.readContract({ address: USDC_ADDRESS, abi: decimalsAbi, functionName: "decimals" }),
    ])
    if (chainId !== BASE_CHAIN_ID || !code || code === "0x" || keccak256(code) !== VAULTATORY_RUNTIME_HASH || decimals !== USDC_DECIMALS) {
        throw new ClaimError("unavailable", "Claims are temporarily unavailable. The vault could not be verified on Base.")
    }
    return true
}

export function readClaimBalance(client: PublicClient, vault: Address, account: Address) {
    return client.readContract({ address: vault, abi: vaultatoryAbi, functionName: "lockedOf", args: [USDC_ADDRESS, account] })
}

export async function submitClaim({ client, wallet, vault, account, isCurrent, onSigning }: {
    client: PublicClient
    wallet: WalletClient
    vault: Address
    account: Address
    isCurrent: () => boolean
    onSigning?: () => void
}) {
    const checkWallet = async () => {
        const [addresses, chainId] = await Promise.all([wallet.getAddresses(), wallet.getChainId()])
        if (!isCurrent() || chainId !== BASE_CHAIN_ID || !addresses.some(address => isAddressEqual(address, account))) {
            throw new ClaimError("wallet-changed", "Your wallet or network changed. Review the connected wallet and try again.")
        }
    }
    await checkWallet()
    await verifyVault(client, vault)
    const balance = await readClaimBalance(client, vault, account)
    if (balance === 0n) throw new ClaimError("empty", "No fees are available to claim. Your balance has been refreshed.")
    const { request } = await client.simulateContract({
        address: vault, abi: vaultatoryAbi, functionName: "unlockAll",
        args: [USDC_ADDRESS, account], account, chain: base,
    })
    await checkWallet()
    onSigning?.()
    return wallet.writeContract({ ...request, account, chain: base })
}

export function claimedAmount(receipt: TransactionReceipt, vault: Address, account: Address): bigint | null {
    if (receipt.status !== "success") return null
    for (const log of receipt.logs) {
        if (!isAddressEqual(log.address, vault)) continue
        try {
            const { args } = decodeEventLog({ abi: vaultatoryAbi, eventName: "Unlocked", data: log.data, topics: log.topics })
            if (isAddressEqual(args.token, USDC_ADDRESS) && isAddressEqual(args.beneficiary, account) && isAddressEqual(args.to, account) && args.amount > 0n) return args.amount
        } catch { /* Unrelated logs are not evidence of a successful claim. */ }
    }
    return null
}
