// @vitest-environment node
import { NextRequest } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { sessionCookie } from "@/lib/server/dashboardSession"

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules() })

const token = "dss_" + "a".repeat(43)

describe.each(["", "/dashboard"])("public chat link with base path '%s'", basePath => {
    it("sends a signed-out visitor to sign in, then back to the chat", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", basePath)
        const { proxy } = await import("@/proxy")
        const response = await proxy(new NextRequest(`http://localhost${basePath}/chat?ref=docs`, { nextConfig: { basePath } }))
        const redirect = new URL(response.headers.get("location")!)
        expect(redirect.pathname).toBe(`${basePath}/auth`)
        expect(redirect.searchParams.get("returnUrl")).toBe(`${basePath}/chat?ref=docs`)
    })
    it("sends a signed-in visitor on the chat sign-in link straight to the chat", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", basePath)
        vi.stubEnv("NEXT_PUBLIC_DASHBOARD_API", "https://api.test")
        vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })))
        const { proxy } = await import("@/proxy")
        const response = await proxy(new NextRequest(`http://localhost${basePath}/auth?returnUrl=${encodeURIComponent(`${basePath}/chat`)}`, {
            nextConfig: { basePath }, headers: { cookie: `${sessionCookie}=${token}` } }))
        expect(response.headers.get("location")).toBe(`http://localhost${basePath}/chat`)
    })
})
