import { render, screen } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import AuthPage from "@/components/pages-components/auth"

const mocks = vi.hoisted(() => ({
    router: { query: {} as Record<string, string> },
}))
vi.mock("next/router", () => ({ useRouter: () => mocks.router }))
vi.mock("@/context/auth", () => ({ useAuthState: () => ({ authData: null }) }))
vi.mock("@/components/sign-in-form", () => ({ SignInForm: () => <div>sign-in form</div> }))
vi.mock("@/components/pages-components/auth-decoration", () => ({ AuthDecoration: () => null }))
vi.mock("@/components/theme-toggle", () => ({ ThemeToggle: () => null }))
vi.mock("@/components/schedule-call-trigger", () => ({
    ScheduleCallTrigger: ({ children }: { children: (open: () => void) => unknown }) => children(() => undefined),
}))

beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "/dashboard")
    mocks.router.query = {}
})

it("offers integrators a chat and a demo from the ordinary sign-in page", () => {
    render(<AuthPage />)
    expect(screen.getByRole("heading", { name: "Log into Layerswap" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Chat with us" })).toHaveAttribute("href", "/auth?returnUrl=%2Fdashboard%2Fchat")
    expect(screen.getByRole("button", { name: "Book a demo" })).toBeInTheDocument()
})

it("says sign-in continues to the chat when it will", () => {
    mocks.router.query = { returnUrl: "/dashboard/chat" }
    render(<AuthPage />)
    expect(screen.getByRole("heading", { name: "Chat with the Layerswap team" })).toBeInTheDocument()
    expect(screen.getByText(/open a private Telegram group/)).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Chat with us" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Book a demo" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Just sign in" })).not.toBeInTheDocument()
})

it("keeps the ordinary page for other return pages", () => {
    mocks.router.query = { returnUrl: "/dashboard/chatty" }
    render(<AuthPage />)
    expect(screen.getByRole("heading", { name: "Log into Layerswap" })).toBeInTheDocument()
})
