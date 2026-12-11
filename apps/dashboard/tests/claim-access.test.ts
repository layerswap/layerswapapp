// @vitest-environment node
import { NextRequest } from "next/server"
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server"
import { afterEach, describe, expect, it, vi } from "vitest"

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules() })

describe.each(["", "/dashboard"])("public claims with base path '%s'", basePath => {
    it("serves public favicon assets without an authentication redirect", async () => {
        const { config } = await import("@/proxy")
        expect(unstable_doesMiddlewareMatch({ config, nextConfig: { basePath }, url: `http://localhost${basePath}/favicon/favicon.ico` })).toBe(false)
        expect(unstable_doesMiddlewareMatch({ config, nextConfig: { basePath }, url: `http://localhost${basePath}/organizations/private` })).toBe(true)
    })
    it.each([false, true])("allows /claim without loading organizations (signed in: %s)", async signedIn => {
        vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", basePath)
        const fetcher = vi.fn()
        vi.stubGlobal("fetch", fetcher)
        const { proxy } = await import("@/proxy")
        const request = new NextRequest(`http://localhost${basePath}/claim`, { nextConfig: { basePath }, headers: signedIn ? { cookie: "dashboardAuthData=malformed" } : {} })
        expect((await proxy(request)).headers.get("x-middleware-next")).toBe("1")
        expect(fetcher).not.toHaveBeenCalled()
    })
    it.each(["/organizations", "/organizations/example/app", "/claim-extra", "/claim/private"])("still protects %s", async path => {
        vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", basePath)
        const { proxy } = await import("@/proxy")
        const response = await proxy(new NextRequest(`http://localhost${basePath}${path}`, { nextConfig: { basePath } }))
        const redirect = new URL(response.headers.get("location")!)
        expect(redirect.pathname).toBe(`${basePath}/auth`)
        expect(redirect.searchParams.get("returnUrl")).toBe(`${basePath}${path}`)
    })
})
