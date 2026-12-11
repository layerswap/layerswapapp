import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { SWRConfig } from "swr"
import { afterEach, expect, it, vi } from "vitest"
import { TrackedAddressTable } from "@/components/earnings/tracked-address-table"
import { TooltipProvider } from "@/components/ui/tooltip"

const data = vi.hoisted(() => [
    { id: "a", address: "0x00000000000000000000000000000000000000AB", label: "Treasury" },
    { id: "b", address: "0x00000000000000000000000000000000000000CD", label: "Rewards" },
])
vi.mock("@/lib/layerSwapApiClient", () => ({
    TRACKED_ADDRESS_LIMIT: 20,
    apiClient: { GetTrackedAddressesAsync: async () => ({ data }) },
}))
vi.mock("wagmi", () => ({ useConnection: () => ({ status: "disconnected" }), usePublicClient: () => ({}) }))
vi.mock("@/lib/vaultatory/settings", () => ({ claimSettings: null }))
vi.mock("@/hooks/useVaultatoryClaim", () => ({
    useVaultVerification: () => ({}),
    useVaultatoryClaim: () => ({ balance: {}, verification: {}, connection: {} }),
}))
afterEach(() => vi.unstubAllGlobals())

it("loads tracked addresses together and refreshes their separate pending balances without a wallet", async () => {
    const [a, b] = data.map(entry => entry.address.toLowerCase())
    const read = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: async () => ({ [b]: "0", [a]: "3500000" }) })
        .mockResolvedValueOnce({ ok: true, json: async () => ({ [a]: "0", [b]: "1250000" }) })
    vi.stubGlobal("fetch", read)
    render(<SWRConfig value={{ provider: () => new Map() }}>
        <QueryClientProvider client={new QueryClient()}><TooltipProvider><TrackedAddressTable /></TooltipProvider></QueryClientProvider>
    </SWRConfig>)
    const treasury = within(await screen.findByRole("row", { name: /Treasury/ }))
    const rewards = within(screen.getByRole("row", { name: /Rewards/ }))
    expect(await treasury.findByText("3.50")).toBeVisible()
    expect(rewards.getByText("0.00")).toBeVisible()
    expect(read).toHaveBeenCalledTimes(1)
    expect(new URL(read.mock.calls[0][0], "http://localhost").searchParams.getAll("address")).toEqual([a, b])
    fireEvent.click(screen.getByRole("button", { name: "Refresh balances" }))
    expect(await rewards.findByText("1.25")).toBeVisible()
    expect(treasury.getByText("0.00")).toBeVisible()
})
