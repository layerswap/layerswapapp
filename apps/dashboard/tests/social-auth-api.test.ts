// @vitest-environment node
import { createHash } from "node:crypto"
import type { NextApiRequest, NextApiResponse } from "next"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import socialAuth from "@/pages/api/auth/social/[...route]"
import { authReturnPath, authReturnUrl, isChatReturn } from "@/lib/authReturnUrl"

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

function request(route: string[], extra: Partial<NextApiRequest> = {}): NextApiRequest {
    return { method: "GET", query: { route }, cookies: {}, ...extra, headers: { host: "dashboard.test", ...extra.headers } } as NextApiRequest
}
function response() {
    const headers = new Map<string, unknown>()
    const result = { statusCode: 200, body: undefined as unknown, location: "", setHeader: (key: string, value: unknown) => headers.set(key, value), getHeader: (key: string) => headers.get(key),
        status(code: number) { this.statusCode = code; return this }, json(body: unknown) { this.body = body; return this },
        redirect(code: number, location: string) { this.statusCode = code; this.location = location; return this } }
    return { result, headers, api: result as unknown as NextApiResponse }
}
function cookieValue(value: unknown) {
    return Buffer.from(JSON.stringify(value)).toString("base64url")
}
function cookies(res: ReturnType<typeof response>) {
    const values: Record<string, string> = {}
    for (const item of res.headers.get("Set-Cookie") as string[] || []) {
        const [key, value] = item.split(";")[0].split("=")
        values[key] = value
    }
    return values
}

describe.each(["", "/dashboard"])("OAuth server flow with base path %s", basePath => {
    let fetcher: ReturnType<typeof vi.fn>
    beforeEach(() => {
        vi.stubEnv("NEXT_PUBLIC_DASHBOARD_API", "https://api.test")
        vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", basePath)
        fetcher = vi.fn(async () => new Response(JSON.stringify(["google", "github"].map(provider => ({ provider, client_id: `${provider}-client` }))), { status: 200 }))
        vi.stubGlobal("fetch", fetcher)
    })

    async function start(provider = "google", returnUrl = "/organizations/acme/app") {
        const res = response()
        await socialAuth(request([provider, "start"], { query: { route: [provider, "start"], returnUrl } }), res.api)
        expect(res.result.statusCode).toBe(302)
        return { res, url: new URL(res.result.location), saved: cookies(res) }
    }

    it.each([
        ["an empty host", ""],
        ["a list of hosts", "layerswap.io,attacker.test"],
        ["a spaced list of hosts", "layerswap.io, attacker.test"],
        ["a path", "attacker.test/path"],
        ["a query", "attacker.test?next=1"],
        ["user info", "person@attacker.test"],
        ["a scheme", "https://attacker.test"],
    ])("starts no sign-in and exchanges no code with %s", async (_, host) => {
        const state = { "__Host-dashboardSocialState": cookieValue({ provider: "google", state: "s".repeat(43), nonce: "n".repeat(43), verifier: "v".repeat(43), returnUrl: "/organizations" }) }
        const started = response()
        await socialAuth(request(["google", "start"], { headers: { "x-forwarded-host": host } }), started.api)
        expect(started.result.location).toBe(`${basePath}/auth?social=error`)
        expect(cookies(started)["__Host-dashboardSocialState"]).toBe("")
        fetcher.mockClear()
        const callback = response()
        await socialAuth(request(["google", "callback"], { cookies: state, headers: { "x-forwarded-host": host },
            query: { route: ["google", "callback"], state: "s".repeat(43), code: "authorization-code" } }), callback.api)
        expect(callback.result.location).toBe(`${basePath}/auth?social=error`)
        expect(fetcher).not.toHaveBeenCalled()
    })

    it("starts no sign-in when the request names no host", async () => {
        const res = response()
        const req = request(["google", "start"])
        delete req.headers.host
        await socialAuth(req, res.api)
        expect(res.result.location).toBe(`${basePath}/auth?social=error`)
    })

    it("builds the callback address from the forwarded host first, then the host", async () => {
        const forwarded = response()
        await socialAuth(request(["google", "start"], { headers: { "x-forwarded-host": "layerswap.io", host: "internal.test" } }), forwarded.api)
        expect(new URL(forwarded.result.location).searchParams.get("redirect_uri")).toBe(`https://layerswap.io${basePath}/api/auth/social/google/callback`)
        const direct = response()
        await socialAuth(request(["google", "start"], { headers: { host: "layerswap-dashboard.vercel.app" } }), direct.api)
        expect(new URL(direct.result.location).searchParams.get("redirect_uri")).toBe(`https://layerswap-dashboard.vercel.app${basePath}/api/auth/social/google/callback`)
    })

    it("uses http only under next dev", async () => {
        const production = response()
        await socialAuth(request(["google", "start"], { headers: { host: "localhost:3000" } }), production.api)
        expect(new URL(production.result.location).searchParams.get("redirect_uri")).toBe(`https://localhost:3000${basePath}/api/auth/social/google/callback`)
        vi.stubEnv("NODE_ENV", "development")
        const development = response()
        await socialAuth(request(["google", "start"], { headers: { host: "localhost:3000" } }), development.api)
        expect(new URL(development.result.location).searchParams.get("redirect_uri")).toBe(`http://localhost:3000${basePath}/api/auth/social/google/callback`)
    })

    it("still shows the sign-in page's email option when DashboardAPI can't list providers", async () => {
        fetcher.mockRejectedValueOnce(new Error("timeout"))
        const session = response()
        await socialAuth(request(["session"]), session.api)
        expect(session.result.statusCode).toBe(200)
        expect(session.result.body).toEqual({ providers: [], pending: null })
    })

    it("sends a failed start to the sign-in page rather than raw JSON", async () => {
        fetcher.mockRejectedValueOnce(new Error("timeout"))
        const started = response()
        await socialAuth(request(["google", "start"]), started.api)
        expect(started.result.location).toBe(`${basePath}/auth?social=error`)
    })

    it("uses plain cookie names under next dev, where the prefix would be refused", async () => {
        vi.stubEnv("NODE_ENV", "development")
        vi.resetModules()
        const { default: devSocialAuth } = await import("@/pages/api/auth/social/[...route]")
        const res = response()
        await devSocialAuth(request(["google", "start"]), res.api)
        const cookie = (res.headers.get("Set-Cookie") as string[])[0]
        expect(cookie).toMatch(/^dashboardSocialState=[^;]+; Path=\/; /)
        expect(cookie).not.toContain("Secure")
    })

    it("leaves the pending cookie's lifetime alone when a code is requested, and takes a typed email from the form", async () => {
        const pending = { "__Host-dashboardSocialPending": cookieValue({ provider: "github", ticket: "private-ticket", email: "", returnUrl: "/organizations" }) }
        const origin = { "sec-fetch-site": "same-origin" }
        fetcher.mockResolvedValueOnce(new Response(null, { status: 200 }))
        const code = response()
        await socialAuth(request(["code"], { method: "POST", cookies: pending, headers: origin, body: { email: "person@example.com" } }), code.api)
        expect(code.result.statusCode).toBe(200)
        expect(code.headers.get("Set-Cookie")).toBeUndefined()
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "dss_" + "a".repeat(43), token_type: "Bearer", expires_in: 3600 }), { status: 200 }))
        const complete = response()
        await socialAuth(request(["complete"], { method: "POST", cookies: pending, headers: origin, body: { email: "person@example.com", code: "123456" } }), complete.api)
        expect(JSON.parse(fetcher.mock.calls.at(-1)![1].body).email).toBe("person@example.com")
    })

    it("hides providers DashboardAPI has not configured", async () => {
        fetcher.mockResolvedValueOnce(new Response("[]", { status: 200 }))
        const res = response()
        await socialAuth(request(["session"]), res.api)
        expect(res.result.body).toEqual({ providers: [], pending: null })
        const started = response()
        fetcher.mockResolvedValueOnce(new Response("[]", { status: 200 }))
        await socialAuth(request(["google", "start"]), started.api)
        expect(started.result.statusCode).toBe(404)
        expect(started.headers.get("Set-Cookie")).toBeUndefined()
    })

    it.each(["google", "github"])("creates a browser-bound %s flow with PKCE, nonce and HttpOnly cookies", async provider => {
        const { res, url } = await start(provider)
        expect(url.searchParams.get("code_challenge_method")).toBe("S256")
        expect(url.searchParams.get("code_challenge")).toHaveLength(43)
        expect(url.searchParams.get("state")).toHaveLength(43)
        expect(url.searchParams.get("nonce")).toHaveLength(43)
        expect(url.searchParams.get("redirect_uri")).toBe(`https://dashboard.test${basePath}/api/auth/social/${provider}/callback`)
        const cookie = (res.headers.get("Set-Cookie") as string[])[0]
        expect(cookie).toContain("HttpOnly; Secure")
        expect(cookie).toContain("SameSite=Lax")
        expect(cookie).toMatch(/^__Host-dashboardSocialState=[^;]+; Path=\/; /)
        expect(cookie).not.toContain("Domain")
        expect(url.searchParams.has("client_secret")).toBe(false)
    })

    it.each(["google", "github"])("accepts a matching %s callback and establishes a session without an email challenge", async provider => {
        const { saved, url } = await start(provider)
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "dss_" + "a".repeat(43), token_type: "Bearer", expires_in: 3600, scope: "layerswap_bridge.partner" }), { status: 200 }))
        const res = response()
        await socialAuth(request([provider, "callback"], { cookies: saved, query: { route: [provider, "callback"], state: url.searchParams.get("state")!, code: "authorization-code" } }), res.api)
        expect(res.result.statusCode).toBe(303)
        expect(res.result.location).toBe(`${basePath}/organizations/acme/app`)
        const body = JSON.parse(fetcher.mock.calls[1][1].body)
        expect(fetcher.mock.calls[1][0]).toBe("https://api.test/api/auth/social/exchange")
        expect(body.provider).toBe(provider)
        expect(createHash("sha256").update(body.code_verifier).digest("base64url")).toBe(url.searchParams.get("code_challenge"))
        expect(body.nonce).toBe(url.searchParams.get("nonce"))
        expect(body.redirect_uri).toBe(url.searchParams.get("redirect_uri"))
        const auth = cookies(res).dashboardSession
        expect(auth).toBe("dss_" + "a".repeat(43))
        expect((res.headers.get("Set-Cookie") as string[]).find(x => x.startsWith("dashboardSession="))).toContain("SameSite=Lax; HttpOnly; Secure")
        expect(res.result.location).not.toContain("token")
    })

    it.each(["state", "cookie", "missing", "provider"])("rejects %s tampering before code exchange", async problem => {
        const { saved, url } = await start()
        const provider = problem === "provider" ? "github" : "google"
        const sent = problem === "cookie" ? { "__Host-dashboardSocialState": saved["__Host-dashboardSocialState"] + "corrupted" } : problem === "missing" ? {} : saved
        const res = response()
        await socialAuth(request([provider, "callback"], { cookies: sent,
            query: { route: [provider, "callback"], state: problem === "state" ? "wrong-state" : url.searchParams.get("state")!, code: "authorization-code" } }), res.api)
        // A readable state cookie still names the page the visitor was heading to, already checked to be in this app.
        const kept = problem === "state" || problem === "provider" ? `&returnUrl=${encodeURIComponent(`${basePath}/organizations/acme/app`)}` : ""
        expect(res.result.location).toBe(`${basePath}/auth?social=error${kept}`)
        expect(fetcher).toHaveBeenCalledTimes(1)
        expect(cookies(res).dashboardSession).toBeUndefined()
    })

    it.each([
        ["a state that is not a string", { state: 1 }],
        ["a state of the wrong shape", { state: "short" }],
        ["a missing verifier", { verifier: undefined }],
        ["a verifier that is not a string", { verifier: { $ne: "" } }],
        ["a nonce of the wrong shape", { nonce: "a".repeat(44) }],
        ["an unknown provider", { provider: "gitlab" }],
    ])("rejects a state cookie with %s before code exchange", async (_, change) => {
        const value = { provider: "google", state: "s".repeat(43), nonce: "n".repeat(43), verifier: "v".repeat(43), returnUrl: "/organizations", ...change }
        const res = response()
        await socialAuth(request(["google", "callback"], { cookies: { "__Host-dashboardSocialState": cookieValue(value) },
            query: { route: ["google", "callback"], state: "s".repeat(43), code: "authorization-code" } }), res.api)
        expect(res.result.location).toBe(`${basePath}/auth?social=error`)
        expect(fetcher).not.toHaveBeenCalled()
    })

    it.each(["null", "1", "[]", "not json"])("rejects a state cookie holding %s", async content => {
        const res = response()
        await socialAuth(request(["google", "callback"], { cookies: { "__Host-dashboardSocialState": Buffer.from(content).toString("base64url") },
            query: { route: ["google", "callback"], state: "s".repeat(43), code: "authorization-code" } }), res.api)
        expect(res.result.location).toBe(`${basePath}/auth?social=error`)
        expect(fetcher).not.toHaveBeenCalled()
    })

    it.each(["https://attacker.test", "//attacker.test", "/auth", "/organizations/../../auth", "/organizations\\@attacker.test", 1])("opens the default page when a state cookie names %s", async returnUrl => {
        const res = response()
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "dss_" + "a".repeat(43), token_type: "Bearer", expires_in: 3600 }), { status: 200 }))
        await socialAuth(request(["google", "callback"], {
            cookies: { "__Host-dashboardSocialState": cookieValue({ provider: "google", state: "s".repeat(43), nonce: "n".repeat(43), verifier: "v".repeat(43), returnUrl }) },
            query: { route: ["google", "callback"], state: "s".repeat(43), code: "authorization-code" } }), res.api)
        expect(res.result.statusCode).toBe(303)
        expect(res.result.location).toBe(`${basePath}/organizations`)
    })

    it.each([
        ["an unknown provider", { provider: "gitlab" }],
        ["a ticket that is not a string", { ticket: 1 }],
        ["an oversized ticket", { ticket: "t".repeat(5000) }],
        ["an invalid email", { email: "not an email" }],
        ["an email that is not a string", { email: ["person@example.com"] }],
    ])("treats a pending cookie with %s as no pending sign-in", async (_, change) => {
        const pending = cookieValue({ provider: "github", ticket: "private-ticket", email: "person@example.com", returnUrl: "/organizations", ...change })
        const session = response()
        await socialAuth(request(["session"], { cookies: { "__Host-dashboardSocialPending": pending } }), session.api)
        expect(session.result.body).toMatchObject({ pending: null })
        const complete = response()
        await socialAuth(request(["complete"], { method: "POST", cookies: { "__Host-dashboardSocialPending": pending }, headers: { "sec-fetch-site": "same-origin" }, body: { email: "person@example.com", code: "123456" } }), complete.api)
        expect(complete.result.statusCode).toBe(400)
        expect(fetcher.mock.calls.some(([url]) => String(url).endsWith("social/complete"))).toBe(false)
    })

    it("opens the default page when a pending cookie names another site", async () => {
        const pending = cookieValue({ provider: "github", ticket: "private-ticket", email: "person@example.com", returnUrl: "https://attacker.test" })
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "dss_" + "a".repeat(43), token_type: "Bearer", expires_in: 3600 }), { status: 200 }))
        const complete = response()
        await socialAuth(request(["complete"], { method: "POST", cookies: { "__Host-dashboardSocialPending": pending }, headers: { "sec-fetch-site": "same-origin" }, body: { code: "123456" } }), complete.api)
        expect(complete.result.body).toEqual({ return_url: `${basePath}/organizations` })
    })

    it("requires same-origin email verification and keeps link tickets out of response bodies", async () => {
        const { saved, url } = await start("github")
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: "email_verification_required", link_ticket: "private-ticket", email: "person@example.com" }), { status: 400 }))
        const callback = response()
        await socialAuth(request(["github", "callback"], { cookies: saved, query: { route: ["github", "callback"], state: url.searchParams.get("state")!, code: "authorization-code" } }), callback.api)
        expect(callback.result.location).toBe(`${basePath}/auth?social=pending`)
        const pendingCookies = cookies(callback)
        const session = response()
        await socialAuth(request(["session"], { cookies: pendingCookies }), session.api)
        expect(session.result.body).toMatchObject({ pending: { provider: "github", email: "person@example.com" } })
        expect(JSON.stringify(session.result.body)).not.toContain("ticket")
        const denied = response()
        await socialAuth(request(["complete"], { method: "POST", cookies: pendingCookies, headers: { "sec-fetch-site": "cross-site", origin: "https://attacker.test" }, body: { code: "123456" } }), denied.api)
        expect(denied.result.statusCode).toBe(403)
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "dss_" + "a".repeat(43), token_type: "Bearer", expires_in: 3600 }), { status: 200 }))
        const complete = response()
        await socialAuth(request(["complete"], { method: "POST", cookies: pendingCookies, headers: { "sec-fetch-site": "same-origin" }, body: { email: "attacker@example.com", code: "123456" } }), complete.api)
        expect(complete.result.body).toEqual({ return_url: `${basePath}/organizations/acme/app` })
        const sent = JSON.parse(fetcher.mock.calls.at(-1)![1].body)
        expect(sent.email).toBe("person@example.com")
        expect(sent.link_ticket).toBe("private-ticket")
        expect(sent.code).toBe("123456")
    })

    it("reports the code limit and ends a pending sign-in whose code was rejected", async () => {
        const { saved, url } = await start("github")
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: "email_verification_required", link_ticket: "private-ticket", email: "person@example.com" }), { status: 400 }))
        const callback = response()
        await socialAuth(request(["github", "callback"], { cookies: saved, query: { route: ["github", "callback"], state: url.searchParams.get("state")!, code: "authorization-code" } }), callback.api)
        const pendingCookies = cookies(callback)
        const origin = { "sec-fetch-site": "same-origin" }

        fetcher.mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "14" } }))
        const limited = response()
        await socialAuth(request(["code"], { method: "POST", cookies: pendingCookies, headers: origin, body: {} }), limited.api)
        expect(limited.result.statusCode).toBe(429)
        expect(limited.headers.get("Retry-After")).toBe("14")
        expect(limited.result.body).toEqual({ retry_after_seconds: 14, error: "You can request another code in 14 seconds." })
        expect(limited.headers.has("Set-Cookie")).toBe(false)

        fetcher.mockResolvedValueOnce(new Response(null, { status: 400 }))
        const rejected = response()
        await socialAuth(request(["complete"], { method: "POST", cookies: pendingCookies, headers: origin, body: { code: "123456" } }), rejected.api)
        expect(rejected.result.statusCode).toBe(400)
        expect(rejected.result.body).toMatchObject({ restart: true })
        expect(cookies(rejected)["__Host-dashboardSocialPending"]).toBe("")
    })

    it("still shows a pending email check when provider discovery fails", async () => {
        const { saved, url } = await start("github")
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: "email_verification_required", link_ticket: "private-ticket", email: "person@example.com" }), { status: 400 }))
        const callback = response()
        await socialAuth(request(["github", "callback"], { cookies: saved, query: { route: ["github", "callback"], state: url.searchParams.get("state")!, code: "authorization-code" } }), callback.api)
        fetcher.mockRejectedValueOnce(new Error("timeout"))
        const session = response()
        await socialAuth(request(["session"], { cookies: cookies(callback) }), session.api)
        expect(session.result.statusCode).toBe(200)
        expect(session.result.body).toEqual({ providers: [], pending: { provider: "github", email: "person@example.com" } })
    })

    it("keeps the pending email challenge reachable when another tab established a session", async () => {
        vi.resetModules()
        const { proxy } = await import("@/proxy")
        const { saved, url } = await start("github")
        fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: "email_verification_required", link_ticket: "private-ticket", email: "person@example.com" }), { status: 400 }))
        const authCookie = "dss_" + "a".repeat(43)
        const callback = response()
        await socialAuth(request(["github", "callback"], { cookies: { ...saved, dashboardSession: authCookie },
            query: { route: ["github", "callback"], state: url.searchParams.get("state")!, code: "authorization-code" } }), callback.api)
        const authPage = new NextRequest(`https://dashboard.test${callback.result.location}`, {
            headers: { cookie: `dashboardSession=${authCookie}` }, nextConfig: { basePath },
        })
        expect((await proxy(authPage)).headers.get("x-middleware-next")).toBe("1")

        const ordinarySignIn = new NextRequest(`https://dashboard.test${basePath}/auth`, {
            headers: { cookie: `dashboardSession=${authCookie}` }, nextConfig: { basePath },
        })
        expect((await proxy(ordinarySignIn)).headers.get("location")).toBe(`https://dashboard.test${basePath}/organizations`)
    })

    it.each(["https://attacker.test", "//attacker.test", "/organizations/../../auth", "/organizations\\@attacker.test", "/organizations/%5cattacker"])("rejects external or invalid return URL %s", value => {
        expect(authReturnUrl(value, basePath)).toBe(`${basePath}/organizations`)
    })
    it("gives email sign-in the same page without the base path, as the router expects", () => {
        expect(authReturnPath(`${basePath}/organizations/My%20Team/app?view=keys`, basePath)).toBe("/organizations/My%20Team/app?view=keys")
        expect(authReturnPath("https://attacker.test", basePath)).toBe("/organizations")
    })
    it("preserves valid organization paths including URL-encoded names", () => {
        expect(authReturnUrl(`${basePath}/organizations/My%20Team/app?view=keys`, basePath)).toBe(`${basePath}/organizations/My%20Team/app?view=keys`)
    })
    it("returns to the support chat after sign-in, and to nothing that merely starts with its name", () => {
        expect(authReturnUrl(`${basePath}/chat`, basePath)).toBe(`${basePath}/chat`)
        expect(authReturnPath(`${basePath}/chat?ref=docs`, basePath)).toBe("/chat?ref=docs")
        expect(isChatReturn(`${basePath}/chat?ref=docs`, basePath)).toBe(true)
        for (const value of [`${basePath}/chatty`, `${basePath}/chat/x`, "https://attacker.test/chat", "//attacker.test/chat", undefined]) {
            expect(isChatReturn(value, basePath)).toBe(false)
        }
        expect(authReturnUrl(`${basePath}/chatty`, basePath)).toBe(`${basePath}/organizations`)
    })
    it("keeps a chat return page when social sign-in fails, so a retry still opens the chat", async () => {
        const chat = `${basePath}/chat`
        fetcher.mockRejectedValueOnce(new Error("timeout"))
        const started = response()
        await socialAuth(request(["google", "start"], { query: { route: ["google", "start"], returnUrl: chat } }), started.api)
        expect(started.result.location).toBe(`${basePath}/auth?social=error&returnUrl=${encodeURIComponent(chat)}`)

        const state = { "__Host-dashboardSocialState": cookieValue({ provider: "google", state: "s".repeat(43), nonce: "n".repeat(43), verifier: "v".repeat(43), returnUrl: chat }) }
        const declined = response()
        await socialAuth(request(["google", "callback"], { cookies: state,
            query: { route: ["google", "callback"], state: "s".repeat(43), error: "access_denied" } }), declined.api)
        expect(declined.result.location).toBe(`${basePath}/auth?social=error&returnUrl=${encodeURIComponent(chat)}`)

        const foreign = response()
        await socialAuth(request(["google", "start"], { query: { route: ["google", "start"], returnUrl: "https://attacker.test" } }), foreign.api)
        expect(fetcher).toHaveBeenCalled()
        expect(foreign.result.location).not.toContain("attacker")
    })
})
