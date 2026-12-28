import { act, fireEvent, render, screen } from "@testing-library/react"
import axios from "axios"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { UserEmailForm } from "@/components/user-email-form"
import { toast } from "@/components/ui/use-toast"
import { AuthProvider } from "@/context/auth"
import { TimerProvider } from "@/context/timer"

const router = vi.hoisted(() => ({ query: {}, push: vi.fn() }))
vi.mock("next/router", () => ({ useRouter: () => router }))
vi.mock("@/components/ui/use-toast", () => ({ toast: vi.fn() }))

const email = "person@example.com"
function renderForm() {
    return render(<AuthProvider><TimerProvider><UserEmailForm /></TimerProvider></AuthProvider>)
}
async function requestCode() {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } })
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Continue with email" })) })
}

beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    vi.stubGlobal("fetch", async () => new Response(null, { status: 401 }))
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
    Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => null })
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it("restores only the email and remaining wait on refresh, then enables resend at expiry", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: { ok: true, retry_after_seconds: 45 } })
    const first = renderForm()
    await requestCode()
    expect(screen.getByRole("timer")).toHaveTextContent("00:45")
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "1234" } })
    first.unmount()
    vi.advanceTimersByTime(39000)
    renderForm()
    expect(screen.getByText(email)).toBeInTheDocument()
    expect(screen.getByLabelText("Verification code")).toHaveValue("")
    expect(screen.getByRole("timer")).toHaveTextContent("00:06")
    expect(screen.queryByRole("button", { name: "Resend" })).not.toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(6000) })
    expect(sessionStorage.length).toBe(0)
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Resend" })) })
    expect(post).toHaveBeenCalledTimes(2)
    expect(screen.getByRole("timer")).toHaveTextContent("00:45")
})

it("handles a 429 on a fresh form without a toast and accepts the existing code", async () => {
    const post = vi.spyOn(axios, "post")
        .mockRejectedValueOnce({ isAxiosError: true, response: { status: 429, data: { retry_after_seconds: 17 } } })
        .mockResolvedValueOnce({ data: { email } })
    renderForm()
    await requestCode()
    expect(screen.getByRole("timer")).toHaveTextContent("00:17")
    expect(toast).not.toHaveBeenCalled()
    await act(async () => { fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } }) })
    expect(post).toHaveBeenLastCalledWith("/api/auth/session", { action: "login", email, code: "123456" })
    expect(router.push).toHaveBeenCalledWith("/organizations")
    expect(sessionStorage.length).toBe(0)
})

it("clears the pending email on address change and handles an older server", async () => {
    vi.spyOn(axios, "post").mockRejectedValueOnce({ isAxiosError: true, response: { status: 429 } })
    const first = renderForm()
    await requestCode()
    expect(screen.getByRole("timer")).toHaveTextContent("01:00")
    fireEvent.click(screen.getByRole("button", { name: "Use a different email" }))
    expect(screen.getByLabelText("Email")).toHaveValue("")
    first.unmount()
    renderForm()
    expect(screen.getByLabelText("Email")).toHaveValue("")
})

it("discards a cooldown that expired while the page was closed", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: { ok: true, retry_after_seconds: 7 } })
    const first = renderForm()
    await requestCode()
    first.unmount()
    vi.advanceTimersByTime(7000)
    renderForm()
    expect(screen.getByLabelText("Email")).toHaveValue("")
    expect(sessionStorage.length).toBe(0)
    expect(post).toHaveBeenCalledTimes(1)
})

it("resyncs a blocked resend even when tab storage is disabled", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage unavailable") })
    vi.spyOn(axios, "post")
        .mockResolvedValueOnce({ data: { ok: true, retry_after_seconds: 3 } })
        .mockRejectedValueOnce({ isAxiosError: true, response: { status: 429, data: { retry_after_seconds: 12 } } })
    renderForm()
    await requestCode()
    act(() => { vi.advanceTimersByTime(3000) })
    vi.mocked(toast).mockClear()
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Resend" })) })
    expect(screen.getByRole("timer")).toHaveTextContent("00:12")
    expect(toast).not.toHaveBeenCalled()
})

it("keeps unrelated failures on the email step", async () => {
    vi.spyOn(axios, "post").mockRejectedValueOnce({ isAxiosError: true, response: { status: 503 } })
    renderForm()
    await requestCode()
    expect(screen.getByLabelText("Email")).toHaveValue(email)
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }))
    expect(sessionStorage.length).toBe(0)
})
