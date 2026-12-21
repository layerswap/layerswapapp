// @vitest-environment node
import { Readable } from "node:stream"
import type { NextApiRequest, NextApiResponse } from "next"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import session from "@/pages/api/auth/session"
import backend from "@/pages/api/backend/[...path]"

const token = "dss_" + "a".repeat(43)
// What browsers send for a request from the dashboard's own pages, and from another site.
const fromDashboard = { "sec-fetch-site": "same-origin" }
const fromAttacker = { "sec-fetch-site": "cross-site", origin: "https://attacker.test" }
function request(extra: Partial<NextApiRequest> = {}, raw = "") {
    return Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), {
        method: "GET", query: {}, cookies: {}, headers: {}, ...extra,
    }) as NextApiRequest
}
function response() {
    const headers = new Map<string, unknown>()
    const result = { statusCode: 200, body: undefined as unknown,
        setHeader: (name: string, value: unknown) => headers.set(name, value), getHeader: (name: string) => headers.get(name),
        status(code: number) { this.statusCode = code; return this },
        json(body: unknown) { this.body = body; return this }, send(body: unknown) { this.body = body; return this }, end() { return this } }
    return { result, headers, api: result as unknown as NextApiResponse }
}
beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_DASHBOARD_API", "https://api.test")
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it("stores the email login credential only in an HttpOnly cookie", async () => {
    const fetcher = vi.fn(async (_input: unknown, _init?: RequestInit) => new Response(JSON.stringify({ access_token: token, token_type: "Bearer", expires_in: 28800 })))
    vi.stubGlobal("fetch", fetcher)
    const res = response()
    await session(request({ method: "POST", headers: fromDashboard, body: { action: "login", email: "person@example.com", code: "123456" } }), res.api)
    expect(res.result.body).toEqual({ email: "person@example.com" })
    expect(res.headers.get("Set-Cookie")).toContain(`dashboardSession=${token}; Path=/; Max-Age=28800; SameSite=Lax; HttpOnly; Secure`)
    expect(fetcher.mock.calls[0][0]).toBe("https://api.test/api/auth/email/login")
    expect(JSON.stringify(res.result.body)).not.toContain(token)
})

it("scopes the session cookie to the dashboard base path and clears the old root cookie", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "/dashboard")
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ access_token: token, token_type: "Bearer", expires_in: 28800 }))))
    const res = response()
    await session(request({ method: "POST", headers: fromDashboard, body: { action: "login", email: "person@example.com", code: "123456" } }), res.api)
    expect(res.headers.get("Set-Cookie")).toEqual([
        `dashboardSession=${token}; Path=/dashboard; Max-Age=28800; SameSite=Lax; HttpOnly; Secure`,
        "dashboardAuthData=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly; Secure",
    ])
})

it("reports a sent code as success when DashboardAPI answers with no body", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200 })))
    const res = response()
    await session(request({ method: "POST", headers: fromDashboard, body: { action: "code", email: "person@example.com" } }), res.api)
    expect(res.result.statusCode).toBe(200)
    expect(res.result.body).toEqual({ ok: true, retry_after_seconds: 60 })
})

it("passes through the initial cooldown for a successful code request", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ retry_after_seconds: 42 })))
    const res = response()
    await session(request({ method: "POST", headers: fromDashboard, body: { action: "code", email: "person@example.com" } }), res.api)
    expect(res.result.body).toEqual({ ok: true, retry_after_seconds: 42 })
})

it.each([
    [JSON.stringify({ retry_after_seconds: 17 }), "17", 17],
    [JSON.stringify({ retry_after_seconds: 9 }), null, 9],
    [null, "1", 1],
    [null, null, 60],
    [JSON.stringify({ retry_after_seconds: -5 }), null, 60],
    [null, "1.5", 60],
    [null, "999999", 60],
] as const)("reports the cooldown from body %s and Retry-After %s", async (body, header, seconds) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 429, headers: header ? { "Retry-After": header } : {} })))
    const res = response()
    await session(request({ method: "POST", headers: fromDashboard, body: { action: "code", email: "person@example.com" } }), res.api)
    expect(res.result.statusCode).toBe(429)
    expect(res.headers.get("Retry-After")).toBe(String(seconds))
    expect(res.result.body).toEqual({
        retry_after_seconds: seconds,
        error: `You can request another code in ${seconds} ${seconds === 1 ? "second" : "seconds"}.`,
    })
})

it.each([
    ["another site", fromAttacker],
    ["a sibling subdomain", { "sec-fetch-site": "same-site", origin: "https://other.dashboard.test" }],
    ["no browser context", { "sec-fetch-site": "none" }],
    ["an old browser on another site", { origin: "https://attacker.test", host: "dashboard.test" }],
    ["an old browser with an opaque origin", { origin: "null", host: "dashboard.test" }],
    ["no origin information", {}],
])("rejects mutation from %s before any backend call", async (_case, headers) => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher)
    const res = response()
    await session(request({ method: "POST", headers, body: { action: "logout" }, cookies: { dashboardSession: token } }), res.api)
    expect(res.result.statusCode).toBe(403)
    expect(fetcher).not.toHaveBeenCalled()
})

it.each([{ host: "dashboard.test" }, { host: "dashboard-xyz.vercel.app", "x-forwarded-host": "dashboard.test" }])(
    "accepts an old browser whose Origin names the host it called (%o)", async hostHeaders => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })))
    const res = response()
    await session(request({ method: "POST", headers: { origin: "https://dashboard.test", ...hostHeaders }, body: { action: "logout" }, cookies: { dashboardSession: token } }), res.api)
    expect(res.result.statusCode).toBe(200)
})

it("rejects the old JavaScript-readable auth cookie", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher)
    const res = response()
    await session(request({ cookies: { dashboardAuthData: JSON.stringify({ access_token: "old-jwt" }) } }), res.api)
    expect(res.result.statusCode).toBe(401)
    expect(fetcher).not.toHaveBeenCalled()
})

it.each([204, 503])("clears the cookie only after server revocation succeeds (%s)", async status => {
    const fetcher = vi.fn(async (_input: unknown, _init?: RequestInit) => new Response(null, { status })); vi.stubGlobal("fetch", fetcher)
    const res = response()
    await session(request({ method: "POST", headers: fromDashboard, body: { action: "logout" }, cookies: { dashboardSession: token } }), res.api)
    expect(fetcher.mock.calls[0][0]).toBe("https://api.test/api/auth/logout")
    expect(res.result.statusCode).toBe(status === 204 ? 200 : 503)
    if (status === 204) expect(res.headers.get("Set-Cookie")).toContain("dashboardSession=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly; Secure")
    else expect(res.headers.get("Set-Cookie")).toBeUndefined()
})

it("forwards organization requests using only the server cookie and preserves multipart bytes", async () => {
    const fetcher = vi.fn(async (_input: unknown, _init?: RequestInit) => new Response("{}")); vi.stubGlobal("fetch", fetcher)
    const res = response()
    const raw = "--boundary\r\nContent-Disposition: form-data; name=logo\r\n\r\npng-data\r\n--boundary--"
    await backend(request({ method: "PUT", query: { path: ["organizations", "42", "upload_logo"], page: "2" },
        headers: { ...fromDashboard, authorization: "Bearer attacker", "content-type": "multipart/form-data; boundary=boundary" },
        cookies: { dashboardSession: token } }, raw), res.api)
    const [url, init] = fetcher.mock.calls[0] as unknown as [URL, RequestInit]
    expect(url.href).toBe("https://api.test/api/organizations/42/upload_logo?page=2")
    expect(init.headers).toEqual({ Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data; boundary=boundary" })
    expect(Buffer.from(init.body as ArrayBuffer).toString()).toBe(raw)
    expect(init.redirect).toBe("error")
})

it.each([["auth", "logout"], ["organizations", "..", "auth"], ["https:", "attacker.test"]])("blocks proxy escape %s", async (...path) => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher)
    const res = response()
    await backend(request({ query: { path }, cookies: { dashboardSession: token } }), res.api)
    expect(res.result.statusCode).toBe(404)
    expect(fetcher).not.toHaveBeenCalled()
})

it.each(["telegram_group", "TELEGRAM_GROUP"])("blocks browser-supplied invites through the %s proxy route", async route => {
    const fetcher = vi.fn()
    vi.stubGlobal("fetch", fetcher)
    const res = response()
    await backend(request({
        method: "PUT",
        query: { path: ["organizations", "42", route] },
        headers: fromDashboard,
        cookies: { dashboardSession: token },
    }, JSON.stringify({ invite_hash: "+untrusted" })), res.api)
    expect(res.result.statusCode).toBe(403)
    expect(fetcher).not.toHaveBeenCalled()
})

it("blocks cross-origin organization writes", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher)
    const res = response()
    await backend(request({ method: "POST", query: { path: ["organizations"] }, headers: fromAttacker, cookies: { dashboardSession: token } }), res.api)
    expect(res.result.statusCode).toBe(403)
    expect(fetcher).not.toHaveBeenCalled()
})

it("clears a rejected session without returning a successful response", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_input: unknown, _init?: RequestInit) => new Response("{}", { status: 401 })))
    const res = response()
    await backend(request({ query: { path: ["organizations"] }, cookies: { dashboardSession: token } }), res.api)
    expect(res.result.statusCode).toBe(401)
    expect(res.headers.get("Set-Cookie")).toContain("dashboardSession=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly; Secure")
})
