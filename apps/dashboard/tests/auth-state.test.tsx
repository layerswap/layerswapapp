import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { AuthProvider, useAuthDataUpdate, useAuthState } from "@/context/auth"

afterEach(() => vi.unstubAllGlobals())

function Header() {
    const { userType, email } = useAuthState()
    return <p>{userType ?? "unknown"} {email}</p>
}
// Each page mounts its own AuthProvider, so a page change is an unmount and a fresh render.
function openPage(status: number, body: unknown = {}) {
    const fetcher = vi.fn(async () => new Response(JSON.stringify(body), { status }))
    vi.stubGlobal("fetch", fetcher)
    return { page: render(<AuthProvider><Header /></AuthProvider>), fetcher }
}

it("keeps the signed-in header across page changes and failed checks, and signs out on a rejected session", async () => {
    const first = openPage(200, { email: "person@example.com" })
    expect(await screen.findByText("main person@example.com")).toBeInTheDocument()
    first.page.unmount()

    const unavailable = openPage(503)
    // Shown straight away on the next page, and still shown after the check fails.
    expect(screen.getByText("main person@example.com")).toBeInTheDocument()
    await waitFor(() => expect(unavailable.fetcher).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(screen.getByText("main person@example.com")).toBeInTheDocument()
    unavailable.page.unmount()

    openPage(401)
    expect(await screen.findByText("NotAuthenticatedUser")).toBeInTheDocument()
})

it("knows the email right after sign-in, even if the following session check fails", async () => {
    function SignIn() {
        const { updateAuthData } = useAuthDataUpdate()
        return <button onClick={() => updateAuthData({ email: "new@example.com" })}>Sign in</button>
    }
    const fetcher = vi.fn()
        .mockResolvedValueOnce(new Response("{}", { status: 401 }))
        .mockResolvedValueOnce(new Response("{}", { status: 503 }))
    vi.stubGlobal("fetch", fetcher)
    render(<AuthProvider><Header /><SignIn /></AuthProvider>)
    expect(await screen.findByText("NotAuthenticatedUser")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    expect(await screen.findByText("main new@example.com")).toBeInTheDocument()
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(screen.getByText("main new@example.com")).toBeInTheDocument()
})
