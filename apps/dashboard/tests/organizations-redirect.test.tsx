import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import OrganizationsPageWrapper from "@/components/pages-components/organizationsPageWrapper"

const mocks = vi.hoisted(() => ({
    auth: { authData: undefined as unknown, email: undefined as string | undefined },
    router: { replace: vi.fn(async () => true) },
    api: { GetOrganizationsAsync: vi.fn(), CreateOrganizationAsync: vi.fn(), CreateAppAsync: vi.fn(), SetDefaultOrganizationAsync: vi.fn() },
}))
vi.mock("next/router", () => ({ useRouter: () => mocks.router }))
vi.mock("@/context/auth", () => ({ useAuthState: () => mocks.auth }))
vi.mock("@/lib/layerSwapApiClient", () => ({ apiClient: mocks.api }))
vi.mock("@/components/component-layout", () => ({ default: ({ children }: { children: unknown }) => children }))

beforeEach(() => {
    vi.clearAllMocks()
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [] })
    mocks.api.CreateOrganizationAsync.mockResolvedValue({ data: { id: 1, name: "personexamplecom" } })
    mocks.api.CreateAppAsync.mockResolvedValue({ data: { id: 10, display_name: "My app" } })
    mocks.api.SetDefaultOrganizationAsync.mockResolvedValue({})
})
afterEach(() => { mocks.auth = { authData: undefined, email: undefined } })

it("opens the user's default organization without asking for a name", async () => {
    mocks.auth = { authData: { email: "person@example.com" }, email: "person@example.com" }
    mocks.api.GetOrganizationsAsync.mockResolvedValue({ data: [
        { id: 1, name: "First", is_default: false }, { id: 2, name: "Default", is_default: true },
    ] })
    render(<OrganizationsPageWrapper />)
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/organizations/Default"))
    expect(screen.queryByRole("textbox", { name: "Organization name" })).not.toBeInTheDocument()
    expect(mocks.api.CreateOrganizationAsync).not.toHaveBeenCalled()
})

it("asks a new user to name their first organization once, even when the session refresh updates auth state", async () => {
    mocks.auth = { authData: { email: "person@example.com" }, email: "person@example.com" }
    mocks.api.CreateOrganizationAsync.mockResolvedValue({ data: { id: 1, name: "Acme Labs" } })
    const page = render(<OrganizationsPageWrapper />)
    mocks.auth = { authData: { email: "Person@example.com" }, email: "Person@example.com" }
    page.rerender(<OrganizationsPageWrapper />)

    fireEvent.change(await screen.findByRole("textbox", { name: "Organization name" }), { target: { value: "Acme Labs" } })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/organizations/Acme%20Labs/My%20app?welcome=1"))
    expect(mocks.api.GetOrganizationsAsync).toHaveBeenCalledTimes(1)
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenCalledTimes(1)
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenCalledWith({ name: "Acme Labs" })
    expect(mocks.api.CreateAppAsync).toHaveBeenCalledTimes(1)
    expect(mocks.api.CreateAppAsync).toHaveBeenCalledWith({ display_name: "My app", is_wallet: false }, 1)
    expect(mocks.api.SetDefaultOrganizationAsync).toHaveBeenCalledTimes(1)
})

it("names the first organization after the email when the user skips", async () => {
    mocks.auth = { authData: { email: "person@example.com" }, email: "person@example.com" }
    render(<OrganizationsPageWrapper />)
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }))
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/organizations/personexamplecom/My%20app?welcome=1"))
    expect(mocks.api.CreateOrganizationAsync).toHaveBeenCalledWith({ name: "personexamplecom" })
})

it("still lets a new user name their organization when the session check failed and the email is unknown", async () => {
    mocks.auth = { authData: null, email: undefined }
    mocks.api.CreateOrganizationAsync.mockResolvedValue({ data: { id: 1, name: "Acme" } })
    render(<OrganizationsPageWrapper />)
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't set up your dashboard account")
    expect(mocks.api.CreateOrganizationAsync).not.toHaveBeenCalled()

    fireEvent.change(screen.getByRole("textbox", { name: "Organization name" }), { target: { value: "Acme" } })
    fireEvent.click(screen.getByRole("button", { name: "Continue" }))
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/organizations/Acme/My%20app?welcome=1"))
})

it("falls back to the organization list when organizations can't be loaded", async () => {
    mocks.auth = { authData: { email: "person@example.com" }, email: "person@example.com" }
    mocks.api.GetOrganizationsAsync.mockRejectedValue(new Error("unavailable"))
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    render(<OrganizationsPageWrapper />)
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/organizations/list"))
})
