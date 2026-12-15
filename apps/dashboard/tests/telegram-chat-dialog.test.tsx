import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Toaster, toast as sonnerToast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest"
import { TelegramChatDialog } from "@/components/telegram-chat-dialog"

const mocks = vi.hoisted(() => ({
    setTelegramGroupInviteHash: vi.fn(),
}))

vi.mock("@/context/settings", () => ({
    useSettingsState: () => ({
        organization: { id: 7, name: "Acme" },
        setTelegramGroupInviteHash: mocks.setTelegramGroupInviteHash,
    }),
}))

const fallback = "Couldn't open a support chat. Please try again later."
let fetchMock: ReturnType<typeof vi.fn>
let openMock: MockInstance<typeof window.open>

beforeEach(() => {
    vi.clearAllMocks()
    fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "/dashboard")
    openMock = vi.spyOn(window, "open").mockReturnValue(null)
})

afterEach(() => {
    act(() => sonnerToast.dismiss())
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

function response(status: number, body: unknown) {
    return { ok: status >= 200 && status < 300, status, json: vi.fn().mockResolvedValue(body) }
}

function openDialog() {
    const onOpenChange = vi.fn()
    render(<><Toaster theme="light" /><TelegramChatDialog open onOpenChange={onOpenChange} /></>)
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }))
    return onOpenChange
}

describe("Telegram chat responses", () => {
    it("renders a structured 403 error and allows a successful retry", async () => {
        fetchMock.mockResolvedValueOnce(response(403, {
            error: { code: "FORBIDDEN", message: "Support chat access denied.", id: "request-1" },
        })).mockResolvedValueOnce(response(200, { invite_hash: "+invite" }))
        const onOpenChange = openDialog()

        expect(await screen.findByText("Support chat access denied.")).toBeInTheDocument()
        expect(screen.getByRole("dialog")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Open chat" })).toBeEnabled()
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(openMock).not.toHaveBeenCalled()
        expect(mocks.setTelegramGroupInviteHash).not.toHaveBeenCalled()

        fireEvent.click(screen.getByRole("button", { name: "Open chat" }))
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
        expect(mocks.setTelegramGroupInviteHash).toHaveBeenCalledWith(7, "+invite")
        expect(openMock).toHaveBeenCalledWith("https://t.me/+invite", "_blank", "noopener,noreferrer")
        expect(fetchMock).toHaveBeenCalledWith("/dashboard/api/telegram/create-chat", expect.objectContaining({
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ organization_id: 7, organization_name: "Acme" }),
        }))
    })

    it.each([
        "Please try again shortly.",
        { code: "RATE_LIMIT", message: "Please try again shortly.", id: "request-2" },
    ])("renders rate-limit errors safely and closes the dialog: %j", async error => {
        fetchMock.mockResolvedValue(response(429, { error }))
        const onOpenChange = openDialog()
        expect(await screen.findByText("Please try again shortly.")).toBeInTheDocument()
        expect(onOpenChange).toHaveBeenCalledWith(false)
        expect(openMock).not.toHaveBeenCalled()
    })

    it("asks the user to sign in when the server finds no session", async () => {
        fetchMock.mockResolvedValueOnce(response(401, { error: "sign in required" }))
        const onOpenChange = openDialog()
        expect(await screen.findByText("Please sign in to open a support chat.")).toBeInTheDocument()
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(openMock).not.toHaveBeenCalled()
    })

    it("preserves plain-text API errors", async () => {
        fetchMock.mockResolvedValue(response(503, { error: "telegram session unavailable" }))
        openDialog()
        expect(await screen.findByText("telegram session unavailable")).toBeInTheDocument()
    })

    it.each([
        null,
        [],
        "Forbidden",
        { error: { code: "FORBIDDEN", id: "request-3" } },
        { error: { message: { nested: "error" } } },
        { error: { message: 403 } },
        { error: " " },
    ])("uses a safe fallback for a malformed error response: %j", async body => {
        fetchMock.mockResolvedValue(response(403, body))
        const onOpenChange = openDialog()
        expect(await screen.findByText(fallback)).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Open chat" })).toBeEnabled()
        expect(onOpenChange).not.toHaveBeenCalled()
        expect(openMock).not.toHaveBeenCalled()
    })

    it("handles a non-JSON rejection", async () => {
        fetchMock.mockResolvedValue({ ...response(403, null), json: vi.fn().mockRejectedValue(new SyntaxError()) })
        openDialog()
        expect(await screen.findByText(fallback)).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Open chat" })).toBeEnabled()
    })

    it.each([{}, 42, " "])("rejects an invalid invite hash: %j", async invite_hash => {
        fetchMock.mockResolvedValue(response(200, { invite_hash }))
        const onOpenChange = openDialog()
        expect(await screen.findByText(fallback)).toBeInTheDocument()
        expect(mocks.setTelegramGroupInviteHash).not.toHaveBeenCalled()
        expect(openMock).not.toHaveBeenCalled()
        expect(onOpenChange).not.toHaveBeenCalled()
    })
})
