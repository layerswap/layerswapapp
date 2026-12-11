import type { ReactNode } from "react"
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SWRConfig } from "swr"
import { encodeAbiParameters, encodeEventTopics, type Hex, type PublicClient, type TransactionReceipt } from "viem"
import { BASE_CHAIN_ID, USDC_ADDRESS, vaultatoryAbi } from "@/lib/vaultatory/contract"
import { loadPending, savePending } from "@/lib/vaultatory/pending"
import { useVaultatoryClaim } from "@/hooks/useVaultatoryClaim"
import { ClaimWallet } from "@/components/claim/claim-wallet"
import { TooltipProvider } from "@/components/ui/tooltip"

const mocks = vi.hoisted(() => ({
    connection: { address: "0x2222222222222222222222222222222222222222", chainId: 8453, status: "connected", connector: { uid: "browser" } } as { address?: `0x${string}`; chainId?: number; status: string; connector: { uid: string } },
    verify: vi.fn(), balance: vi.fn(), submit: vi.fn(), wallet: vi.fn(), switchChain: vi.fn(), connect: vi.fn(), disconnect: vi.fn(),
}))
function connectedWallets() {
    const { address, chainId, connector } = mocks.connection
    return address ? [{ accounts: [address], chainId, connector }] : []
}
vi.mock("wagmi", () => ({
    useConfig: () => ({}), useConnection: () => mocks.connection, useConnections: connectedWallets,
    useConnect: () => ({ mutateAsync: mocks.connect, isPending: false, error: null, reset: vi.fn() }),
    useDisconnect: () => ({ mutate: mocks.disconnect, isPending: false, error: null, reset: vi.fn() }),
    useConnectors: () => [{ id: "injected", uid: "browser", name: "Browser wallet" }, { id: "walletConnect", uid: "mobile", name: "WalletConnect" }],
}))
vi.mock("wagmi/actions", () => ({ getConnection: () => mocks.connection, getConnections: connectedWallets, getWalletClient: (...args: unknown[]) => mocks.wallet(...args), switchChain: (...args: unknown[]) => mocks.switchChain(...args) }))
vi.mock("@/lib/vaultatory/client", async importOriginal => ({
    ...await importOriginal<typeof import("@/lib/vaultatory/client")>(),
    verifyVault: (...args: unknown[]) => mocks.verify(...args), readClaimBalance: (...args: unknown[]) => mocks.balance(...args), submitClaim: (...args: unknown[]) => mocks.submit(...args),
}))
vi.mock("@/components/claim/claim-shell", () => ({ ClaimShell: ({ children, wallet }: { children: ReactNode; wallet: ReactNode }) => <><header>{wallet}</header><main>{children}</main></> }))

const vault = "0x1111111111111111111111111111111111111111" as const
const account = "0x2222222222222222222222222222222222222222" as const
const other = "0x3333333333333333333333333333333333333333" as const
const hash = `0x${"ab".repeat(32)}` as Hex
const replacementHash = `0x${"cd".repeat(32)}` as Hex
const settings = { vault, rpcUrl: "https://rpc.example", projectId: "test" }
const pending = { version: 1, chainId: BASE_CHAIN_ID, vault, token: USDC_ADDRESS, account, hash } as const

function deferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (reason: unknown) => void
    const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
    return { promise, resolve, reject }
}
function setup() {
    const receipt = deferred<TransactionReceipt>()
    const wait = vi.fn().mockReturnValue(receipt.promise)
    const client = { waitForTransactionReceipt: wait } as unknown as PublicClient
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    const swr = { provider: () => new Map(), shouldRetryOnError: false }
    const wrapper = ({ children }: { children: ReactNode }) => <SWRConfig value={swr}><QueryClientProvider client={queryClient}><TooltipProvider>{children}</TooltipProvider></QueryClientProvider></SWRConfig>
    return { client, wrapper, wait, receipt }
}
function successfulReceipt(amount = 50_000_001n): TransactionReceipt {
    return {
        transactionHash: hash, status: "success",
        logs: [{ address: vault, topics: encodeEventTopics({ abi: vaultatoryAbi, eventName: "Unlocked", args: { token: USDC_ADDRESS, beneficiary: account, to: account } }), data: encodeAbiParameters([{ type: "uint256" }], [amount]) }],
    } as unknown as TransactionReceipt
}

beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ [account]: "2500000", [other]: "3000000" }) }))
    vi.clearAllMocks()
    mocks.connection = { address: account, chainId: BASE_CHAIN_ID, status: "connected", connector: { uid: "browser" } }
    mocks.verify.mockReset().mockResolvedValue(true)
    mocks.balance.mockReset().mockResolvedValue(125_500_000n)
    mocks.submit.mockReset().mockResolvedValue(hash)
    mocks.wallet.mockReset().mockResolvedValue({})
    mocks.switchChain.mockReset().mockResolvedValue({ id: BASE_CHAIN_ID })
})

afterEach(() => vi.unstubAllGlobals())

describe("claim lifecycle", () => {
    it("prevents duplicates while preparing, signing, and pending", async () => {
        const signing = deferred<Hex>()
        mocks.submit.mockReturnValue(signing.promise)
        const { client, wrapper } = setup()
        const { result } = renderHook(() => useVaultatoryClaim(settings, client), { wrapper })
        await waitFor(() => expect(result.current.balance.isSuccess).toBe(true))
        let claim!: Promise<void>
        act(() => { claim = result.current.claim(); void result.current.claim() })
        await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1))
        await act(async () => { signing.resolve(hash); await claim })
        await act(() => result.current.claim())
        expect(mocks.submit).toHaveBeenCalledTimes(1)
        expect(loadPending(vault, account)?.hash).toBe(hash)
    })
    it("restores a pending claim without sending again, then uses the actual receipt amount", async () => {
        savePending(pending)
        const { client, wrapper, receipt, wait } = setup()
        const { result } = renderHook(() => useVaultatoryClaim(settings, client), { wrapper })
        await waitFor(() => expect(wait).toHaveBeenCalled())
        expect(result.current.transaction?.status).toBe("pending")
        await act(async () => receipt.resolve(successfulReceipt()))
        await waitFor(() => expect(result.current.transaction?.status).toBe("confirmed"))
        expect(result.current.transaction?.amount).toBe(50_000_001n)
        expect(loadPending(vault, account)).toBeNull()
        expect(mocks.submit).not.toHaveBeenCalled()
    })
    it("keeps a timed-out transaction pending and supports retrying confirmation", async () => {
        savePending(pending)
        const { client, wrapper, wait, receipt } = setup()
        wait.mockRejectedValueOnce(new Error("timeout"))
        const { result } = renderHook(() => useVaultatoryClaim(settings, client), { wrapper })
        await waitFor(() => expect(result.current.trackingError).toContain("longer"))
        expect(result.current.transaction?.status).toBe("pending")
        expect(loadPending(vault, account)).not.toBeNull()
        act(() => { void result.current.retryTracking() })
        await waitFor(() => expect(wait).toHaveBeenCalledTimes(2))
        await act(async () => receipt.resolve(successfulReceipt()))
        await waitFor(() => expect(result.current.transaction?.status).toBe("confirmed"))
    })
    it.each(["cancelled", "repriced"])("handles a %s replacement without treating cancellation as success", async reason => {
        savePending(pending)
        const { client, wrapper, wait, receipt } = setup()
        const replacement = deferred<TransactionReceipt>()
        wait.mockReturnValueOnce(receipt.promise).mockReturnValue(replacement.promise)
        const { result } = renderHook(() => useVaultatoryClaim(settings, client), { wrapper })
        await waitFor(() => expect(wait).toHaveBeenCalled())
        await act(async () => {
            wait.mock.calls[0][0].onReplaced({ reason, transaction: { hash: replacementHash } })
            receipt.resolve({ ...successfulReceipt(), transactionHash: replacementHash })
        })
        if (reason === "cancelled") {
            await waitFor(() => expect(result.current.transaction?.status).toBe("cancelled"))
            expect(loadPending(vault, account)).toBeNull()
        } else {
            await waitFor(() => expect(wait).toHaveBeenCalledTimes(2))
            expect(loadPending(vault, account)?.hash).toBe(replacementHash)
            await act(async () => replacement.resolve({ ...successfulReceipt(), transactionHash: replacementHash }))
            await waitFor(() => expect(result.current.transaction?.status).toBe("confirmed"))
        }
    })
    it.each(["reverted", "unverified"])("does not claim success for a %s receipt", async status => {
        savePending(pending)
        const { client, wrapper, wait, receipt } = setup()
        const { result } = renderHook(() => useVaultatoryClaim(settings, client), { wrapper })
        await waitFor(() => expect(wait).toHaveBeenCalled())
        await act(async () => receipt.resolve({ ...successfulReceipt(), status: status === "reverted" ? "reverted" : "success", logs: [] }))
        await waitFor(() => expect(result.current.transaction?.status).toBe(status))
        expect(result.current.transaction?.amount).toBeUndefined()
    })
    it("isolates balances and pending transactions when accounts change or disconnect", async () => {
        savePending(pending)
        mocks.balance.mockImplementation((_client, _vault, address) => Promise.resolve(address === account ? 125_500_000n : 1n))
        const { client, wrapper } = setup()
        const { result, rerender } = renderHook(() => useVaultatoryClaim(settings, client), { wrapper })
        await waitFor(() => expect(result.current.balance.data).toBe(125_500_000n))
        act(() => { mocks.connection = { ...mocks.connection, address: other }; rerender() })
        expect(result.current.transaction).toBeNull()
        expect(result.current.balance.data).not.toBe(125_500_000n)
        await waitFor(() => expect(result.current.balance.data).toBe(1n))
        act(() => { mocks.connection = { ...mocks.connection, address: undefined, status: "disconnected" }; rerender() })
        expect(result.current.balance.data).toBeUndefined()
        act(() => { mocks.connection = { ...mocks.connection, address: account, status: "connected" }; rerender() })
        await waitFor(() => expect(result.current.transaction?.hash).toBe(hash))
    })
})

describe("claim page states", () => {
    it("switches networks without submitting a claim", async () => {
        mocks.connection.chainId = 1
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        const button = await screen.findByRole("button", { name: "Switch to Base" })
        await waitFor(() => expect(button).toBeEnabled())
        await userEvent.setup().click(button)
        await waitFor(() => expect(mocks.switchChain).toHaveBeenCalledWith(expect.anything(), { connector: mocks.connection.connector, chainId: BASE_CHAIN_ID }))
        expect(mocks.submit).not.toHaveBeenCalled()
    })
    it("shows undistributed fees for the active wallet while an empty vault balance disables claiming", async () => {
        mocks.balance.mockResolvedValue(0n)
        const { client, wrapper } = setup()
        const { rerender } = render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        expect(await screen.findByText("2.50 USDC")).toBeVisible()
        mocks.connection.address = other
        rerender(<ClaimWallet settings={settings} client={client} />)
        expect(screen.queryByText("2.50 USDC")).not.toBeInTheDocument()
        expect(await screen.findByText("3.00 USDC")).toBeVisible()
        expect(await screen.findByText("No fees available to claim.")).toBeVisible()
        expect(screen.getByRole("button", { name: "Claim all" })).toBeDisabled()
    })
    it("keeps funded claims available when pending fees cannot be loaded", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }))
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        expect(await screen.findByText("Unavailable")).toBeVisible()
        await waitFor(() => expect(screen.getByRole("button", { name: "Claim all" })).toBeEnabled())
    })
    it("shows RPC failure as unavailable rather than zero", async () => {
        mocks.balance.mockRejectedValue(new Error("RPC failed"))
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        expect(await screen.findByText("Balance unavailable", {}, { timeout: 3000 })).toBeVisible()
        expect(screen.queryByText("No fees available to claim.")).not.toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Claim all" })).toBeDisabled()
    })
    it("offers browser and mobile connections without signing or reading an account balance", async () => {
        mocks.connection = { ...mocks.connection, address: undefined, status: "disconnected" }
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        fireEvent.click(screen.getAllByRole("button", { name: "Connect wallet" })[0])
        expect(await screen.findByRole("button", { name: "Browser wallet" })).toBeVisible()
        fireEvent.click(screen.getByRole("button", { name: "WalletConnect · Mobile or QR code" }))
        await waitFor(() => expect(mocks.connect).toHaveBeenCalledWith({ connector: expect.objectContaining({ id: "walletConnect" }) }))
        expect(mocks.submit).not.toHaveBeenCalled()
        expect(mocks.balance).not.toHaveBeenCalled()
    })
    it("reports a declined signature and leaves claiming available", async () => {
        mocks.submit.mockRejectedValue({ code: 4001 })
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        await waitFor(() => expect(screen.getByRole("button", { name: "Claim all" })).toBeEnabled())
        fireEvent.click(screen.getByRole("button", { name: "Claim all" }))
        expect(await screen.findByRole("alert")).toHaveTextContent("declined")
        expect(screen.getByRole("button", { name: "Claim all" })).toBeEnabled()
    })
})
