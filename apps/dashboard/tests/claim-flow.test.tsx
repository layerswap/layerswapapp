import type { ReactNode } from "react"
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { encodeAbiParameters, encodeEventTopics, type Hex, type PublicClient, type TransactionReceipt } from "viem"
import { BASE_CHAIN_ID, USDC_ADDRESS, vaultatoryAbi } from "@/lib/vaultatory/contract"
import { loadPending, savePending } from "@/lib/vaultatory/pending"
import { useVaultatoryClaim } from "@/hooks/useVaultatoryClaim"
import { useClaimTransactionStore } from "@/stores/claimTransactionStore"
import { ClaimWallet } from "@/components/claim/claim-wallet"
import { TooltipProvider } from "@/components/ui/tooltip"

type TestWallet = {
    accounts: Hex[]
    chainId: number
    connector: { id: string; uid: string }
}

const mocks = vi.hoisted(() => ({
    connection: {
        address: undefined as Hex | undefined,
        chainId: 8453,
        status: "disconnected",
        connector: { id: "injected", uid: "browser" },
    },
    otherWallets: [] as TestWallet[],
    verify: vi.fn(), balance: vi.fn(), submit: vi.fn(), wallet: vi.fn(), switchChain: vi.fn(), connect: vi.fn(),
}))
function connectedWallets() {
    const { address, chainId, connector } = mocks.connection
    const active = address ? [{ accounts: [address], chainId, connector }] : []
    return [...active, ...mocks.otherWallets]
}
vi.mock("@layerswap/wallet-evm/base", () => ({
    getEvmConfig: () => ({}),
    useEvmStore: (select: (state: unknown) => unknown) => select({
        wagmiAccount: { ...mocks.connection, connectorId: mocks.connection.connector.id },
        connections: connectedWallets(),
    }),
}))
vi.mock("@layerswap/ui-kit", () => ({ useLayerswapConnect: () => ({ connect: mocks.connect, isMounted: true }) }))
vi.mock("@/components/claim/claim-connect", () => ({ ClaimConnect: () => null }))
vi.mock("wagmi/actions", () => ({ getAccount: () => mocks.connection, getConnections: connectedWallets, getWalletClient: (...args: unknown[]) => mocks.wallet(...args), switchChain: (...args: unknown[]) => mocks.switchChain(...args) }))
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
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}><TooltipProvider>{children}</TooltipProvider></QueryClientProvider>
    return { client, wrapper, wait, receipt }
}
function successfulReceipt(amount = 50_000_001n): TransactionReceipt {
    return {
        transactionHash: hash, status: "success",
        logs: [{ address: vault, topics: encodeEventTopics({ abi: vaultatoryAbi, eventName: "Unlocked", args: { token: USDC_ADDRESS, beneficiary: account, to: account } }), data: encodeAbiParameters([{ type: "uint256" }], [amount]) }],
    } as unknown as TransactionReceipt
}

beforeEach(() => {
    useClaimTransactionStore.setState({ transactions: {} })
    vi.clearAllMocks()
    mocks.connection = { address: account, chainId: BASE_CHAIN_ID, status: "connected", connector: { id: "injected", uid: "browser" } }
    mocks.otherWallets = []
    mocks.verify.mockReset().mockResolvedValue(true)
    mocks.balance.mockReset().mockResolvedValue(125_500_000n)
    mocks.submit.mockReset().mockResolvedValue(hash)
    mocks.wallet.mockReset().mockResolvedValue({})
    mocks.switchChain.mockReset().mockResolvedValue({ id: BASE_CHAIN_ID })
})

describe("claim lifecycle", () => {
    it("reads a tracked balance before its wallet connects and uses that wallet for the claim", async () => {
        const { client, wrapper } = setup()
        const { result, rerender } = renderHook(() => useVaultatoryClaim(settings, client, other), { wrapper })
        await waitFor(() => expect(result.current.balance.isSuccess).toBe(true))
        expect(mocks.balance).toHaveBeenCalledWith(client, vault, other)
        expect(result.current.canClaim).toBe(false)

        const connector = { id: "walletConnect", uid: "mobile" }
        mocks.otherWallets = [{ accounts: [other], chainId: BASE_CHAIN_ID, connector }]
        rerender()
        expect(result.current.canClaim).toBe(true)
        await act(() => result.current.claim())
        expect(mocks.wallet).toHaveBeenCalledWith(expect.anything(), { connector, account: other, chainId: BASE_CHAIN_ID })
        const [claim] = mocks.submit.mock.calls[0]
        expect(claim.isCurrent()).toBe(true)
        mocks.otherWallets = []
        expect(claim.isCurrent()).toBe(false)
    })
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
            expect(result.current.transaction?.status).toBe("cancelled")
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
    it("shows an empty balance and disables claiming", async () => {
        mocks.balance.mockResolvedValue(0n)
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        expect(await screen.findByText("No fees available to claim.")).toBeVisible()
        expect(screen.getByRole("button", { name: "Claim all" })).toBeDisabled()
    })
    it("shows RPC failure as unavailable rather than zero", async () => {
        mocks.balance.mockRejectedValue(new Error("RPC failed"))
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        expect(await screen.findByText("Balance unavailable", {}, { timeout: 3000 })).toBeVisible()
        expect(screen.queryByText("No fees available to claim.")).not.toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Claim all" })).toBeDisabled()
    })
    it("opens Layerswap Connect without signing or reading an account balance", async () => {
        mocks.connection = { ...mocks.connection, address: undefined, status: "disconnected" }
        const { client, wrapper } = setup()
        render(<ClaimWallet settings={settings} client={client} />, { wrapper })
        await userEvent.setup().click(screen.getByRole("button", { name: "Connect wallet" }))
        expect(mocks.connect).toHaveBeenCalledTimes(1)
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
