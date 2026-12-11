import { StrictMode } from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import ChatPage from "@/components/pages-components/chat"

const mocks = vi.hoisted(() => ({
    auth: { authData: undefined as unknown, email: undefined as string | undefined },
    api: { GetOrganizationsAsync: vi.fn(), CreateOrganizationAsync: vi.fn(), CreateAppAsync: vi.fn(), SetDefaultOrganizationAsync: vi.fn() },
    open: vi.fn(),
}))
vi.mock("@/context/auth", () => ({ useAuthState: () => mocks.auth }))
vi.mock("@/lib/layerSwapApiClient", () => ({ apiClient: mocks.api }))
vi.mock("@/components/theme-toggle", () => ({ ThemeToggle: () => null }))
vi.mock("@/components/schedule-call-trigger", () => ({
    ScheduleCallTrigger: ({ children }: { children: (open: () => void) => unknown }) => children(() => undefined),
}))

let fetchMock: ReturnType<typeof vi.fn>
const signedIn = { authData: { email: "person@example.com" }, email: "person@example.com" }
const acme = { id: 7, name: "Acme", is_default: true, logo_url: "" }

function response(status: number, body: unknown) {
    return new Response(JSON.stringify(body), { status })
}

beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth = signedIn
    fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "/dashboard")
    // A tab object, as when the browser allows the new tab.
    mocks.open.mockReturnValue({ opener: window })
    vi.spyOn(window, "open").mockImplementation(mocks.open)
    mocks.api.SetDefaultOrganizationAsync.mockResolvedValue({})
    mocks.api.CreateAppAsync.mockResolvedValue({ data: { id: 10, display_name: "My app" } })
})
afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

it("waits for the session check before doing anything", () => {
    mocks.auth = { authData: undefined, email: undefined }
    render(<ChatPage />)
    expect(screen.getByText("Setting up your chat")).toBeInTheDocument()
    expect(mocks.api.GetOrganizationsAsync).not.toHaveBeenCalled()
})

it("opens an organization's existing chat without creating another", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [{ ...acme, is_default: false, id: 1, name: "Other" }, { ...acme, telegram_group_invite_hash: "+existing" }] })
    render(<ChatPage />)
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+existing", "_blank"))
    expect(fetchMock).not.toHaveBeenCalled()
    const button = screen.getByRole("link", { name: "Open Telegram" })
    expect(button).toHaveAttribute("href", "https://t.me/+existing")
    expect(button).toHaveAttribute("target", "_blank")
    expect(screen.getByText(/opened your private group .* in a new tab/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Continue to dashboard" })).toHaveAttribute("href", "/organizations/Acme")
})

it("asks a new user to name their organization once, then names the organization and chat after it", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [] })
    mocks.api.CreateOrganizationAsync.mockResolvedValue({ data: { ...acme, name: "Acme Labs" } })
    fetchMock.mockResolvedValue(response(200, { invite_hash: "+fresh" }))
    const page = render(<StrictMode><ChatPage /></StrictMode>)
    mocks.auth = { ...signedIn }
    page.rerender(<StrictMode><ChatPage /></StrictMode>)

    const input = await screen.findByRole("textbox", { name: "Organization name" })
    expect(mocks.api.GetOrganizationsAsync).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled()
    fireEvent.change(input, { target: { value: "  Acme   Labs " } })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))

    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+fresh", "_blank"))
    expect(mocks.open).toHaveBeenCalledTimes(1)
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenCalledTimes(1)
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenCalledWith({ name: "Acme Labs" })
    expect(mocks.api.CreateAppAsync).toHaveBeenCalledTimes(1)
    expect(mocks.api.SetDefaultOrganizationAsync).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith("/dashboard/api/telegram/create-chat", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ organization_id: 7, organization_name: "Acme Labs" }),
    }))
})

it("names the organization after the email when the user skips the name", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [] })
    mocks.api.CreateOrganizationAsync.mockResolvedValue({ data: { ...acme, name: "personexamplecom" } })
    fetchMock.mockResolvedValue(response(200, { invite_hash: "+skipped" }))
    render(<ChatPage />)
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }))
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+skipped", "_blank"))
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenCalledWith({ name: "personexamplecom" })
})

it("keeps the name step with DashboardAPI's reason when it refuses the name, so the user can change it or skip", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [] })
    mocks.api.CreateOrganizationAsync
        .mockRejectedValueOnce({ response: { data: { error: { message: "Organization name is already taken." } } } })
        .mockResolvedValueOnce({ data: { ...acme, name: "personexamplecom" } })
    fetchMock.mockResolvedValue(response(200, { invite_hash: "+after" }))
    render(<ChatPage />)
    fireEvent.change(await screen.findByRole("textbox", { name: "Organization name" }), { target: { value: "Taken" } })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Organization name is already taken.")
    expect(screen.getByRole("textbox", { name: "Organization name" })).toHaveValue("Taken")
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "Skip" }))
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+after", "_blank"))
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenLastCalledWith({ name: "personexamplecom" })
})

it("doesn't ask for a name when the user already has an organization", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [acme] })
    fetchMock.mockResolvedValue(response(200, { invite_hash: "+member" }))
    render(<ChatPage />)
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+member", "_blank"))
    expect(screen.queryByRole("textbox", { name: "Organization name" })).not.toBeInTheDocument()
    expect(mocks.api.CreateOrganizationAsync).not.toHaveBeenCalled()
})

it("uses the stored chat when another request is already creating it", async () => {
    mocks.api.GetOrganizationsAsync
        .mockResolvedValueOnce({ data: [acme] })
        .mockResolvedValueOnce({ data: [{ ...acme, telegram_group_invite_hash: "+raced" }] })
    fetchMock.mockResolvedValue(response(429, { error: "you already have a chat open — check Telegram" }))
    render(<ChatPage />)
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+raced", "_blank"))
})

it("says to check Telegram when the chat is still being created", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [acme] })
    fetchMock.mockResolvedValue(response(429, { error: "you already have a chat open — check Telegram" }))
    render(<ChatPage />)
    expect(await screen.findByText(/Your chat is being set up/)).toBeInTheDocument()
    expect(mocks.open).not.toHaveBeenCalled()
})

it("shows the error with a retry and a demo booking, and retries successfully", async () => {
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [acme] })
    fetchMock
        .mockResolvedValueOnce(response(503, { error: "telegram rate-limited, try again shortly" }))
        .mockResolvedValueOnce(response(200, { invite_hash: "+retry" }))
    render(<ChatPage />)
    expect(await screen.findByRole("alert")).toHaveTextContent("telegram rate-limited, try again shortly")
    expect(screen.getByRole("button", { name: "Book a demo instead" })).toBeInTheDocument()
    expect(mocks.open).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith("https://t.me/+retry", "_blank"))
})

it("explains when the user skips the name and there is no email to name the organization after", async () => {
    mocks.auth = { authData: null, email: undefined }
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [] })
    render(<ChatPage />)
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't set up your dashboard account")
    expect(mocks.api.CreateOrganizationAsync).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
})

it("keeps the dashboard tab and offers a button when the browser blocks the new tab", async () => {
    mocks.open.mockReturnValue(null)
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [{ ...acme, telegram_group_invite_hash: "+blocked" }] })
    render(<ChatPage />)
    expect(await screen.findByText(/Open it in Telegram to start the conversation/)).toBeInTheDocument()
    const button = screen.getByRole("link", { name: "Open Telegram" })
    expect(button).toHaveAttribute("href", "https://t.me/+blocked")
    expect(button).toHaveAttribute("target", "_blank")
    expect(button).toHaveAttribute("rel", "noopener noreferrer")
})
