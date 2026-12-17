import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import ClaimPage from "@/components/claim/claim-page"
import { readClaimBalance, submitClaim } from "@/lib/vaultatory/client"

vi.mock("@/lib/vaultatory/settings", () => ({
    claimSettings: { vault: "0x1111111111111111111111111111111111111111", rpcUrl: "https://rpc.example" },
}))
vi.mock("@/lib/vaultatory/client", () => ({
    verifyVault: vi.fn(async () => true),
    readClaimBalance: vi.fn(async () => 125_500_000n),
    submitClaim: vi.fn(),
}))

afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
})

it("shares the Layerswap Connect session with Base claims without a WalletConnect project", async () => {
    class Observer {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", Observer)
    vi.stubGlobal("IntersectionObserver", Observer)
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    vi.stubGlobal("scrollTo", vi.fn())
    vi.stubGlobal("fetch", async () => Response.json({ count: 0, data: [] }))

    const address = "0x2222222222222222222222222222222222222222"
    let authorized = false
    const provider = {
        on: vi.fn(),
        removeListener: vi.fn(),
        async request({ method }: { method: string }) {
            if (method === "eth_chainId") {
                return "0x2105"
            }
            if (method === "eth_requestAccounts") {
                authorized = true
                return [address]
            }
            if (method === "eth_accounts") {
                return authorized ? [address] : []
            }
            throw new Error("Unsupported method")
        },
    }
    const info = { name: "Test Wallet", rdns: "io.test.wallet", uuid: crypto.randomUUID(), icon: "data:image/svg+xml,<svg/>" }
    window.addEventListener("eip6963:requestProvider", () => {
        window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { provider, info } }))
    }, { once: true })

    render(<ClaimPage />)
    const connect = await screen.findByRole("button", { name: "Connect wallet" })
    await waitFor(() => expect(connect).toBeEnabled())
    fireEvent.click(connect)
    expect(await screen.findByRole("dialog", { name: "Connect wallet" })).toBeVisible()
    const theme = getComputedStyle(document.documentElement)
    expect(theme.getPropertyValue("--ls-border-radius-xl")).toBe("24px")
    expect(theme.getPropertyValue("--ls-colors-secondary-700")).toContain("var(--popover)")
    expect(theme.getPropertyValue("--ls-colors-secondary-500")).toContain("var(--muted)")
    expect(theme.getPropertyValue("--ls-colors-primary-text")).toContain("var(--popover-foreground)")
    expect(screen.queryByRole("button", { name: "Filter by provider" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /WalletConnect/ })).not.toBeInTheDocument()
    expect(readClaimBalance).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole("button", { name: /Test Wallet/ }))

    await waitFor(() => expect(screen.getByRole("button", { name: "Claim all" })).toBeEnabled())
    expect(readClaimBalance).toHaveBeenCalledWith(expect.anything(), expect.anything(), address)
    fireEvent.click(screen.getByRole("button", { name: /Test Wallet/ }))
    expect(await screen.findByRole("dialog", { name: "Connected wallets" })).toBeVisible()
    expect(submitClaim).not.toHaveBeenCalled()
})
