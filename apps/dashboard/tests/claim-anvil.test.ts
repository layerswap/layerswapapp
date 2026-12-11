// @vitest-environment node
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { createPublicClient, createTestClient, createWalletClient, encodeAbiParameters, http, keccak256, pad, parseAbi, type Hex } from "viem"
import { base } from "viem/chains"
import { claimedAmount, readClaimBalance, submitClaim, verifyVault } from "@/lib/vaultatory/client"
import { USDC_ADDRESS } from "@/lib/vaultatory/contract"

const rpcUrl = process.env.VAULTATORY_ANVIL_RPC
const vault = "0x1111111111111111111111111111111111111111" as const
const tokenAbi = parseAbi([
    "function mint(address to, uint256 amount)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function balanceOf(address account) view returns (uint256)",
])
const ownerAbi = parseAbi([
    "function lock(address token, address beneficiary, uint256 amount)",
    "function reclaim(address token, address beneficiary, uint256 amount, address to)",
])

describe.skipIf(!rpcUrl)("approved Vaultatory bytecode on a local EVM", () => {
    it("locks funds, handles an adjusted allocation, and transfers the full remaining balance", async () => {
        const url = new URL(rpcUrl!)
        if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) throw new Error("This test only accepts a local Anvil RPC")
        const transport = http(rpcUrl)
        const client = createPublicClient({ transport })
        const testClient = createTestClient({ mode: "anvil", transport })
        const wallet = createWalletClient({ chain: base, transport })
        expect(await client.getChainId()).toBe(8453)
        expect(await client.request({ method: "web3_clientVersion" })).toMatch(/anvil/i)
        const [owner, beneficiary] = await wallet.getAddresses()
        const runtime = readFileSync("tests/fixtures/vaultatory-runtime.hex", "utf8").trim() as Hex
        const tokenRuntime = readFileSync("tests/fixtures/claim-token-runtime.hex", "utf8").trim() as Hex
        const snapshot = await testClient.snapshot()
        try {
            await testClient.setCode({ address: vault, bytecode: runtime })
            await testClient.setCode({ address: USDC_ADDRESS, bytecode: tokenRuntime })
            await testClient.setStorageAt({ address: vault, index: pad("0x00"), value: pad(owner) })
            const slot = (address: Hex, index: Hex) => keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [address, index]))
            for (const address of [owner, beneficiary, vault]) {
                await testClient.setStorageAt({ address: USDC_ADDRESS, index: slot(address, pad("0x00")), value: pad("0x00") })
            }
            await testClient.setStorageAt({ address: vault, index: slot(beneficiary, slot(USDC_ADDRESS, pad("0x01"))), value: pad("0x00") })
            const confirm = (hash: Hex) => client.waitForTransactionReceipt({ hash })
            await confirm(await wallet.writeContract({ account: owner, address: USDC_ADDRESS, abi: tokenAbi, functionName: "mint", args: [owner, 125_500_000n] }))
            await confirm(await wallet.writeContract({ account: owner, address: USDC_ADDRESS, abi: tokenAbi, functionName: "approve", args: [vault, 125_500_000n] }))
            await confirm(await wallet.writeContract({ account: owner, address: vault, abi: ownerAbi, functionName: "lock", args: [USDC_ADDRESS, beneficiary, 125_500_000n] }))
            await expect(verifyVault(client, vault)).resolves.toBe(true)
            expect(await readClaimBalance(client, vault, beneficiary)).toBe(125_500_000n)
            // The displayed allocation changes before the beneficiary signs.
            await confirm(await wallet.writeContract({ account: owner, address: vault, abi: ownerAbi, functionName: "reclaim", args: [USDC_ADDRESS, beneficiary, 25_000_000n, owner] }))
            const beneficiaryWallet = createWalletClient({ account: beneficiary, chain: base, transport: http(rpcUrl) })
            // Anvil returns every unlocked account; a browser wallet exposes the selected one.
            beneficiaryWallet.getAddresses = async () => [beneficiary]
            const hash = await submitClaim({ client, wallet: beneficiaryWallet, vault, account: beneficiary, isCurrent: () => true })
            const receipt = await confirm(hash)
            expect(claimedAmount(receipt, vault, beneficiary)).toBe(100_500_000n)
            expect(await readClaimBalance(client, vault, beneficiary)).toBe(0n)
            expect(await client.readContract({ address: USDC_ADDRESS, abi: tokenAbi, functionName: "balanceOf", args: [beneficiary] })).toBe(100_500_000n)
            await expect(submitClaim({ client, wallet: beneficiaryWallet, vault, account: beneficiary, isCurrent: () => true })).rejects.toThrow("No fees")
        } finally {
            await testClient.revert({ id: snapshot })
        }
    }, 30_000)
})
