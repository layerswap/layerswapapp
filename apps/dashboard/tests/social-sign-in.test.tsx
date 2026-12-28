import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest"
import { SignInForm } from "@/components/sign-in-form"
import { AuthProvider } from "@/context/auth"
import { TimerProvider } from "@/context/timer"

const router = vi.hoisted(() => ({ query: {} as Record<string, string> }))
vi.mock("next/router", () => ({ useRouter: () => router }))
beforeEach(() => {
    router.query = {}
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => null })
})
afterEach(() => vi.unstubAllGlobals())
// The code input's short focus timers call React after unmount, which throws once jsdom is torn down.
afterAll(() => new Promise(resolve => setTimeout(resolve, 50)))

function renderForm() {
    return render(<AuthProvider><TimerProvider><SignInForm /></TimerProvider></AuthProvider>)
}

it("shows configured providers alongside the email alternative", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ providers: ["google", "github"], pending: null }), { status: 200 })))
    router.query = { returnUrl: "/organizations/My Team/app" }
    renderForm()
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toHaveAttribute("href", "/api/auth/social/google/start?returnUrl=%2Forganizations%2FMy%20Team%2Fapp")
    expect(screen.getByRole("link", { name: "Continue with GitHub" })).toHaveAttribute("href", "/api/auth/social/github/start?returnUrl=%2Forganizations%2FMy%20Team%2Fapp")
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeInTheDocument()
})

it("shows the providers as loading until DashboardAPI says which are configured", async () => {
    let answer: (value: Response) => void = () => undefined
    vi.stubGlobal("fetch", vi.fn((url: string) => url === "/api/auth/session"
        ? Promise.resolve(new Response("{}", { status: 401 }))
        : new Promise<Response>(resolve => { answer = resolve })))
    renderForm()
    for (const name of ["Continue with Google", "Continue with GitHub"]) expect(screen.getByRole("button", { name })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeInTheDocument()

    answer(new Response(JSON.stringify({ providers: ["github"], pending: null }), { status: 200 }))
    expect(await screen.findByRole("link", { name: "Continue with GitHub" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Continue with Google" })).not.toBeInTheDocument()
})

it("drops the loading providers when discovery fails, leaving email sign-in", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })))
    renderForm()
    await waitFor(() => expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeInTheDocument()
})

it("renders an dashboard-requested email challenge and can return to normal sign-in", async () => {
    const fetcher = vi.fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ providers: ["github"], pending: { provider: "github", email: "person@example.com" } }), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    vi.stubGlobal("fetch", (url: string, ...args: unknown[]) => url === "/api/auth/session" ? Promise.resolve(new Response("{}", { status: 401 })) : fetcher(url, ...args))
    renderForm()
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveValue("person@example.com"))
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly")
    expect(screen.queryByRole("button", { name: "Continue with email" })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }))
    await waitFor(() => expect(screen.getByRole("button", { name: "Verify and sign in" })).toBeDisabled())
    expect(fetcher.mock.calls[1][0]).toBe("/api/auth/social/code")
    expect(screen.getByLabelText("Verification code")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Resend code/ })).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "Back to sign-in" }))
    expect(await screen.findByRole("button", { name: "Continue with email" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Continue with GitHub" })).toBeInTheDocument()
    expect(fetcher.mock.calls[2][0]).toBe("/api/auth/social/cancel")
})

it("keeps the pending social verification available during a code cooldown", async () => {
    const fetcher = vi.fn()
        .mockResolvedValueOnce(Response.json({ providers: ["github"], pending: { provider: "github", email: "person@example.com" } }))
        .mockResolvedValueOnce(Response.json({ retry_after_seconds: 21 }, { status: 429 }))
    vi.stubGlobal("fetch", (url: string) => url === "/api/auth/session" ? Promise.resolve(new Response(null, { status: 401 })) : fetcher(url))
    renderForm()
    fireEvent.click(await screen.findByRole("button", { name: "Send verification code" }))
    expect(await screen.findByRole("button", { name: "Resend code (21s)" })).toBeDisabled()
    expect(screen.getByLabelText("Verification code")).toBeEnabled()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
})

it("returns to the provider buttons when a rejected code ends the social sign-in", async () => {
    const fetcher = vi.fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ providers: ["github"], pending: { provider: "github", email: "person@example.com" } }), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ error: "The code could not be verified. Please sign in again.", restart: true }), { status: 400 }))
    vi.stubGlobal("fetch", (url: string, ...args: unknown[]) => url === "/api/auth/session" ? Promise.resolve(new Response("{}", { status: 401 })) : fetcher(url, ...args))
    renderForm()
    fireEvent.click(await screen.findByRole("button", { name: "Send verification code" }))
    fireEvent.change(await screen.findByLabelText("Verification code"), { target: { value: "123456" } })
    fireEvent.click(await screen.findByRole("button", { name: "Verify and sign in" }))
    expect(await screen.findByRole("link", { name: "Continue with GitHub" })).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("The code could not be verified. Please sign in again.")
    expect(screen.queryByLabelText("Verification code")).not.toBeInTheDocument()
})

it("shows a readable error when a sign-in response has no body", async () => {
    const fetcher = vi.fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ providers: ["github"], pending: { provider: "github", email: "person@example.com" } }), { status: 200 }))
        .mockResolvedValueOnce(new Response(null, { status: 413 }))
    vi.stubGlobal("fetch", (url: string, ...args: unknown[]) => url === "/api/auth/session" ? Promise.resolve(new Response("{}", { status: 401 })) : fetcher(url, ...args))
    renderForm()
    fireEvent.click(await screen.findByRole("button", { name: "Send verification code" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in failed. Please try again.")
})

it("keeps email sign-in available when provider discovery fails", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 503 }))
    vi.stubGlobal("fetch", fetcher)
    renderForm()
    await waitFor(() => expect(fetcher).toHaveResolved())
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Continue with Google" })).not.toBeInTheDocument()
})

it("shows one callback error and keeps the email alternative", async () => {
    router.query = { social: "error" }
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ providers: [], pending: null }), { status: 200 })))
    renderForm()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeInTheDocument()
})
