import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { createPublicClient, custom, encodeAbiParameters, encodeEventTopics, encodeFunctionData, keccak256, type Hex, type TransactionReceipt, type WalletClient } from "viem"
import { claimedAmount, readClaimBalance, submitClaim, verifyVault } from "@/lib/vaultatory/client"
import { BASE_CHAIN_ID, USDC_ADDRESS, VAULTATORY_RUNTIME_HASH, formatUsdc, vaultatoryAbi } from "@/lib/vaultatory/contract"
import { claimErrorMessage } from "@/lib/vaultatory/errors"
import { readClaimSettings } from "@/lib/vaultatory/settings"
import { claimKey, clearPending, loadPending, savePending } from "@/lib/vaultatory/pending"

const vault = "0x1111111111111111111111111111111111111111" as const
const account = "0x2222222222222222222222222222222222222222" as const
const other = "0x3333333333333333333333333333333333333333" as const
const hash = `0x${"ab".repeat(32)}` as Hex
const runtime = readFileSync("tests/fixtures/vaultatory-runtime.hex", "utf8").trim() as Hex

function clients(options: { chainId?: number; code?: Hex; decimals?: number; balance?: bigint; rpcError?: boolean } = {}) {
    const request = vi.fn(async ({ method, params }: { method: string; params?: unknown }) => {
        if (options.rpcError) throw new Error("RPC unavailable")
        if (method === "eth_chainId") return `0x${(options.chainId ?? BASE_CHAIN_ID).toString(16)}`
        if (method === "eth_getCode") return options.code ?? runtime
        if (method === "eth_call") {
            const [{ data }] = params as [{ data: Hex }]
            return encodeAbiParameters([{ type: "uint256" }], [data === "0x313ce567" ? BigInt(options.decimals ?? 6) : options.balance ?? 125_500_000n])
        }
        throw new Error(`Unexpected method ${method}`)
    })
    const client = createPublicClient({ transport: custom({ request }, { retryCount: 0 }) })
    const walletMethods = {
        getAddresses: vi.fn().mockResolvedValue([account]), getChainId: vi.fn().mockResolvedValue(BASE_CHAIN_ID),
        writeContract: vi.fn().mockResolvedValue(hash),
    }
    return { client, wallet: walletMethods as unknown as WalletClient, walletMethods, request }
}

describe("Vaultatory contract boundary", () => {
    it("pins the approved runtime and beneficiary selectors", () => {
        expect(keccak256(runtime)).toBe(VAULTATORY_RUNTIME_HASH)
        expect(encodeFunctionData({ abi: vaultatoryAbi, functionName: "unlockAll", args: [USDC_ADDRESS, account] }).slice(0, 10)).toBe("0x30fb67be")
        expect(encodeFunctionData({ abi: vaultatoryAbi, functionName: "lockedOf", args: [USDC_ADDRESS, account] }).slice(0, 10)).toBe("0xb9b3e06a")
    })
    it("verifies the chain, runtime, and decimals and reads the beneficiary's ledger", async () => {
        const { client, request } = clients()
        await expect(verifyVault(client, vault)).resolves.toBe(true)
        await expect(readClaimBalance(client, vault, account)).resolves.toBe(125_500_000n)
        expect(JSON.stringify(request.mock.calls)).toContain(encodeFunctionData({ abi: vaultatoryAbi, functionName: "lockedOf", args: [USDC_ADDRESS, account] }).toLowerCase())
    })
    it.each([{ chainId: 1 }, { code: "0x" as Hex }, { code: "0x6000" as Hex }, { decimals: 18 }, { rpcError: true }])("fails closed for %j", async options => {
        await expect(verifyVault(clients(options).client, vault)).rejects.toThrow()
    })
    it("simulates and sends only unlockAll to the connected beneficiary on Base", async () => {
        const { client, wallet, walletMethods, request } = clients()
        await expect(submitClaim({ client, wallet, vault, account, isCurrent: () => true })).resolves.toBe(hash)
        expect(walletMethods.writeContract).toHaveBeenCalledWith(expect.objectContaining({ address: vault, functionName: "unlockAll", args: [USDC_ADDRESS, account], account, chain: expect.objectContaining({ id: BASE_CHAIN_ID }) }))
        expect(walletMethods.getAddresses).toHaveBeenCalledTimes(2)
        expect(request.mock.calls.filter(([call]) => call.method === "eth_call")).toHaveLength(3)
    })
    it("does not sign a reclaimed or empty balance", async () => {
        const { client, wallet, walletMethods } = clients({ balance: 0n })
        await expect(submitClaim({ client, wallet, vault, account, isCurrent: () => true })).rejects.toThrow("No fees")
        expect(walletMethods.writeContract).not.toHaveBeenCalled()
    })
    it.each(["account", "chain", "connection"])("stops when the %s changes during preparation", async kind => {
        const { client, wallet, walletMethods } = clients()
        if (kind === "account") walletMethods.getAddresses.mockResolvedValueOnce([account]).mockResolvedValue([other])
        if (kind === "chain") walletMethods.getChainId.mockResolvedValueOnce(BASE_CHAIN_ID).mockResolvedValue(1)
        const isCurrent = vi.fn().mockReturnValueOnce(true).mockReturnValue(kind !== "connection")
        await expect(submitClaim({ client, wallet, vault, account, isCurrent })).rejects.toThrow("changed")
        expect(walletMethods.writeContract).not.toHaveBeenCalled()
    })
    it("uses the confirmed event amount and rejects unrelated or reverted receipts", () => {
        const receipt = {
            status: "success", logs: [{ address: vault, topics: encodeEventTopics({ abi: vaultatoryAbi, eventName: "Unlocked", args: { token: USDC_ADDRESS, beneficiary: account, to: account } }), data: encodeAbiParameters([{ type: "uint256" }], [50_000_001n]) }],
        } as unknown as TransactionReceipt
        expect(claimedAmount(receipt, vault, account)).toBe(50_000_001n)
        expect(claimedAmount(receipt, vault, other)).toBeNull()
        expect(claimedAmount(receipt, other, account)).toBeNull()
        expect(claimedAmount({ ...receipt, status: "reverted" }, vault, account)).toBeNull()
    })
})

describe("precision, settings, and transaction storage", () => {
    it.each([[0n, "0.000000"], [1n, "0.000001"], [125_500_000n, "125.500000"], [9007199254740993123456n, "9,007,199,254,740,993.123456"]])("formats %s without losing precision", (amount, formatted) => {
        expect(formatUsdc(amount as bigint)).toBe(formatted)
    })
    it("requires explicit browser-safe configuration", () => {
        expect(readClaimSettings({})).toBeNull()
        expect(readClaimSettings({ vault, rpcUrl: "https://rpc.example", projectId: "test" })).not.toBeNull()
        for (const rpcUrl of ["javascript:alert(1)", "https://secret:password@rpc.example", "http://rpc.example"]) {
            expect(readClaimSettings({ vault, rpcUrl, projectId: "test" })).toBeNull()
        }
        expect(readClaimSettings({ vault: "0x0000000000000000000000000000000000000000", rpcUrl: "https://rpc.example", projectId: "test" })).toBeNull()
    })
    it("restores only a valid transaction for the exact account, vault, chain, and token", () => {
        const pending = { version: 1, chainId: BASE_CHAIN_ID, vault, token: USDC_ADDRESS, account, hash } as const
        expect(savePending(pending)).toBe(true)
        expect(loadPending(vault, account)).toEqual(pending)
        expect(loadPending(vault, other)).toBeNull()
        for (const overrides of [{ chainId: 1 }, { token: other }, { vault: other }, { account: other }, { hash: "bad" }, { version: 2 }]) {
            sessionStorage.setItem(claimKey(vault, account), JSON.stringify({ ...pending, ...overrides }))
            expect(loadPending(vault, account)).toBeNull()
        }
        savePending(pending)
        clearPending(vault, account)
        expect(loadPending(vault, account)).toBeNull()
    })
    it("handles corrupt or unavailable storage", () => {
        sessionStorage.setItem(claimKey(vault, account), "invalid")
        expect(loadPending(vault, account)).toBeNull()
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked") })
        expect(savePending({ version: 1, chainId: BASE_CHAIN_ID, vault, token: USDC_ADDRESS, account, hash })).toBe(false)
    })
    it.each([
        [{ cause: { code: 4001 } }, "declined"],
        [{ cause: { name: "InsufficientFundsError" } }, "ETH on Base"],
        [{ cause: { name: "ContractFunctionRevertedError", data: { errorName: "ZeroAmount" } } }, "balance changed"],
        [{ cause: { name: "ContractFunctionRevertedError" } }, "reverted"],
        [{ name: "ContractFunctionRevertedError", cause: { name: "AbiErrorSignatureNotFoundError" } }, "reverted"],
        [new Error("https://private-rpc.example/key"), "Could not reach"],
    ])("reports provider errors without leaking raw details", (error, text) => expect(claimErrorMessage(error)).toContain(text))
})
