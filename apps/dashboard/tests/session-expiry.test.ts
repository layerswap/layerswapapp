// @vitest-environment node
import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const token = "dss_" + "a".repeat(43)
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe.each(["", "/dashboard"])("page requests with base path %s", basePath => {
    beforeEach(() => {
        vi.stubEnv("NEXT_PUBLIC_DASHBOARD_API", "https://api.test")
        vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", basePath)
        vi.resetModules()
        // The proxy logs DashboardAPI failures; the outage cases below cause them on purpose.
        vi.spyOn(console, "error").mockImplementation(() => { })
    })
    async function open(path: string, backendStatus: number | null, cookie = `dashboardSession=${token}`) {
        vi.stubGlobal("fetch", vi.fn(async () => backendStatus === null
            ? Promise.reject(new Error("timeout")) : new Response("{}", { status: backendStatus })))
        const { proxy } = await import("@/proxy")
        return proxy(new NextRequest(`https://dashboard.test${basePath}${path}`, { headers: { cookie }, nextConfig: { basePath } }))
    }
    const cleared = `dashboardSession=; Path=${basePath || "/"}; Max-Age=0; SameSite=Lax; HttpOnly; Secure`

    it("sends an expired session to sign-in and back to the same page", async () => {
        const response = await open("/organizations/acme/app?view=keys", 401)
        expect(response.headers.get("location")).toBe(
            `https://dashboard.test${basePath}/auth?returnUrl=${encodeURIComponent(`${basePath}/organizations/acme/app?view=keys`)}`)
        expect(response.headers.getSetCookie()).toContain(cleared)
    })

    it("keeps the page for a visitor without a session", async () => {
        const response = await open("/organizations/acme/app?view=keys", 200, "")
        expect(response.headers.get("location")).toBe(
            `https://dashboard.test${basePath}/auth?returnUrl=${encodeURIComponent(`${basePath}/organizations/acme/app?view=keys`)}`)
    })

    it("loads the sign-in page itself when the session has expired, without a redirect loop", async () => {
        const response = await open(`/auth?returnUrl=${encodeURIComponent(`${basePath}/organizations/acme`)}`, 401)
        expect(response.headers.get("location")).toBeNull()
        expect(response.headers.get("x-middleware-next")).toBe("1")
        expect(response.headers.getSetCookie()).toContain(cleared)
    })

    it.each([503, null])("loads pages, and keeps the sign-in page, while DashboardAPI is unavailable (%s)", async status => {
        for (const page of ["/auth", "/organizations/list", "/organizations/acme/app"]) {
            const response = await open(page, status)
            expect(response.headers.get("x-middleware-next")).toBe("1")
            expect(response.headers.get("location")).toBeNull()
        }
    })

    it("checks an organization page's session with its membership request only", async () => {
        const fetcher = vi.fn(async () => new Response(JSON.stringify({ data: [{ name: "Acme" }] }), { status: 200 }))
        vi.stubGlobal("fetch", fetcher)
        const { proxy } = await import("@/proxy")
        const response = await proxy(new NextRequest(`https://dashboard.test${basePath}/organizations/acme/app`,
            { headers: { cookie: `dashboardSession=${token}` }, nextConfig: { basePath } }))
        expect(response.headers.get("x-middleware-next")).toBe("1")
        expect(fetcher).toHaveBeenCalledTimes(1)
        expect(String((fetcher.mock.calls[0] as unknown[])[0])).toBe("https://api.test/api/organizations")
    })
})

it("sends every expired request to the same sign-in page without a logout call or an error", async () => {
    // The backend route cleared the cookie with its 401, so no logout call is needed.
    const fetcher = vi.fn()
    vi.stubGlobal("fetch", fetcher)
    const assign = vi.fn()
    vi.stubGlobal("window", { location: { pathname: "/organizations/acme/app", search: "?view=keys", assign } })
    axios.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        const response = { status: 401, statusText: "Unauthorized", data: {}, headers: {}, config } as AxiosResponse
        throw new AxiosError("Unauthorized", AxiosError.ERR_BAD_REQUEST, config, null, response)
    }
    vi.resetModules()
    const { default: LayerSwapApiClient } = await import("@/lib/layerSwapApiClient")
    const client = new LayerSwapApiClient()
    const settled = vi.fn()

    for (const request of [client.GetOrganizationsAsync(), client.GetAppsAsync("1"), client.GetAppsAsync("2")])
        request.then(settled, settled)
    await vi.waitFor(() => expect(assign).toHaveBeenCalledTimes(3))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(new Set(assign.mock.calls.map(call => call[0]))).toEqual(new Set([`/auth?returnUrl=${encodeURIComponent("/organizations/acme/app?view=keys")}`]))
    expect(settled).not.toHaveBeenCalled()
    expect(fetcher).not.toHaveBeenCalled()
    axios.defaults.adapter = undefined
})
