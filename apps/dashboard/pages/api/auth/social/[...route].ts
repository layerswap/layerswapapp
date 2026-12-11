import { appendCookies, authRequest, basePath, cookieAttributes, requestOrigin, sameOrigin, saveSession } from "@/lib/server/dashboardSession"
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import type { NextApiRequest, NextApiResponse } from "next"
import { authReturnUrl } from "@/lib/authReturnUrl"

type Provider = "google" | "github"
type ProviderConfiguration = { provider: Provider; client_id: string }
type State = { provider: Provider; state: string; nonce: string; verifier: string; returnUrl: string }
type Pending = { provider: Provider; ticket: string; email: string; returnUrl: string }
// These cookies hold a sign-in in progress, not signed or encrypted, like the session cookie that holds
// a finished one. A browser can edit its own, so each value is checked as request input, and DashboardAPI
// still requires the provider code or emailed code that goes with it. What must not happen is another
// site writing them: browsers only accept a __Host- cookie from this exact host, so a subdomain can't
// plant a link ticket next to someone else's email. `next dev` serves plain HTTP, where the prefix is refused.
const cookiePrefix = process.env.NODE_ENV === "development" ? "" : "__Host-"
const stateCookie = `${cookiePrefix}dashboardSocialState`
const pendingCookie = `${cookiePrefix}dashboardSocialPending`
const providers: Provider[] = ["google", "github"]

function encode(value: State | Pending): string {
    return Buffer.from(JSON.stringify(value)).toString("base64url")
}

function decode(value: string | undefined): Record<string, unknown> {
    if (!value || value.length > 12000) throw new Error("Sign-in expired")
    return JSON.parse(Buffer.from(value, "base64url").toString("utf8"))
}

function isProvider(value: unknown): value is Provider {
    return providers.includes(value as Provider)
}

function isRandomValue(value: unknown): value is string {
    return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value)
}

function isTicket(value: unknown): value is string {
    return typeof value === "string" && value.length < 5000
}

function randomValue(): string {
    return randomBytes(32).toString("base64url")
}

function readState(value: string | undefined, base: string): State {
    const { provider, state, nonce, verifier, returnUrl } = decode(value)
    if (!isProvider(provider) || !isRandomValue(state) || !isRandomValue(nonce) || !isRandomValue(verifier)) throw new Error("Sign-in expired")
    return { provider, state, nonce, verifier, returnUrl: authReturnUrl(returnUrl, base) }
}

function readPending(value: string | undefined, base: string): Pending {
    const { provider, ticket, email, returnUrl } = decode(value)
    if (!isProvider(provider) || !isTicket(ticket) || (email !== "" && !emailAddress(email))) throw new Error("Sign-in expired")
    return { provider, ticket, email, returnUrl: authReturnUrl(returnUrl, base) }
}

function setCookie(res: NextApiResponse, name: string, value: string, seconds: number) {
    appendCookies(res, `${name}=${value}; ${cookieAttributes("/", seconds)}`)
}

async function dashboardRequest(path: string, body?: Record<string, string>) {
    const response = await authRequest(path, undefined, body)
    return { ok: response.ok, status: response.status, data: await response.json().catch(() => ({})) }
}

async function providerConfigurations(): Promise<ProviderConfiguration[]> {
    const { ok, data } = await dashboardRequest("social/providers")
    if (!ok || !Array.isArray(data)) throw new Error("Social sign-in unavailable")
    return data.filter((item): item is ProviderConfiguration => isProvider(item?.provider)
        && typeof item.client_id === "string" && item.client_id.length > 0)
}

// This dashboard's own route on the host the request was sent to. It has to be registered with the
// provider, which refuses any other address, so a host that isn't registered fails the sign-in.
function callbackUri(req: NextApiRequest, base: string, provider: Provider): string {
    return `${requestOrigin(req)}${base}/api/auth/social/${provider}/callback`
}

function saveAuth(res: NextApiResponse, data: Record<string, unknown>) {
    saveSession(res, data)
    setCookie(res, pendingCookie, "", 0)
}

function queryString(value: string | string[] | undefined): string {
    if (typeof value !== "string") throw new Error("Invalid sign-in response")
    return value
}

function emailAddress(value: unknown): value is string {
    return typeof value === "string" && value.length <= 256 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

// Keeps the page the visitor was heading to, such as the support chat, when they retry after a failed
// social sign-in. The default page needs no parameter.
function failedSignInReturnUrl(req: NextApiRequest, base: string): string | undefined {
    let returnUrl: string
    if (req.query.route?.[1] === "start") returnUrl = authReturnUrl(req.query.returnUrl, base)
    else {
        try { returnUrl = readState(req.cookies[stateCookie], base).returnUrl } catch { return undefined }
    }
    return returnUrl === authReturnUrl(undefined, base) ? undefined : returnUrl
}

export default async function socialAuth(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "private, no-store")
    res.setHeader("Referrer-Policy", "no-referrer")
    let base: string | null = null
    try {
        base = basePath()
        const route = req.query.route
        if (!Array.isArray(route)) return res.status(404).json({ error: "Not found" })

        if (route.length === 1 && route[0] === "session" && req.method === "GET") {
            let pending: Pending | null = null
            try { pending = readPending(req.cookies[pendingCookie], base) } catch { /* Expired flows show the normal sign-in form. */ }
            // A pending email check does not need the provider list, so a discovery failure must not hide it.
            const available = await providerConfigurations().catch(() => [])
            return res.status(200).json({ providers: available.map(x => x.provider),
                pending: pending ? { provider: pending.provider, email: pending.email } : null })
        }

        if (route.length === 2 && isProvider(route[0]) && route[1] === "start" && req.method === "GET") {
            const provider = route[0]
            const selected = (await providerConfigurations()).find(x => x.provider === provider)
            if (!selected) return res.status(404).json({ error: "Provider unavailable" })
            const redirectUri = callbackUri(req, base, provider)
            const state: State = { provider, state: randomValue(), nonce: randomValue(),
                verifier: randomValue(), returnUrl: authReturnUrl(req.query.returnUrl, base) }
            setCookie(res, stateCookie, encode(state), 600)
            setCookie(res, pendingCookie, "", 0)
            const url = new URL(provider === "google" ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://github.com/login/oauth/authorize")
            Object.entries({ client_id: selected.client_id, redirect_uri: redirectUri, response_type: "code", state: state.state,
                scope: provider === "google" ? "openid email" : "read:user user:email", nonce: state.nonce,
                code_challenge: createHash("sha256").update(state.verifier).digest("base64url"), code_challenge_method: "S256" })
                .forEach(([key, value]) => url.searchParams.set(key, value))
            return res.redirect(302, url.href)
        }

        if (route.length === 2 && isProvider(route[0]) && route[1] === "callback" && req.method === "GET") {
            const state = readState(req.cookies[stateCookie], base)
            const responseState = queryString(req.query.state)
            if (state.provider !== route[0] || responseState.length !== state.state.length
                || !timingSafeEqual(Buffer.from(responseState), Buffer.from(state.state))) throw new Error("Invalid sign-in response")
            setCookie(res, stateCookie, "", 0)
            if (req.query.error) throw new Error("Provider declined sign-in")
            const result = await dashboardRequest("social/exchange", { provider: state.provider,
                authorization_code: queryString(req.query.code), code_verifier: state.verifier, nonce: state.nonce,
                redirect_uri: callbackUri(req, base, state.provider) })
            if (result.ok) {
                saveAuth(res, result.data)
                return res.redirect(303, state.returnUrl)
            }
            if (result.data.error === "email_verification_required" && isTicket(result.data.link_ticket)
                && typeof result.data.email === "string") {
                const pending: Pending = { provider: state.provider, ticket: result.data.link_ticket, email: result.data.email,
                    returnUrl: state.returnUrl }
                setCookie(res, pendingCookie, encode(pending), 300)
                const claimReturn = state.returnUrl.startsWith(`${base}/organizations?claim_token=`)
                    ? `&returnUrl=${encodeURIComponent(state.returnUrl)}` : ""
                return res.redirect(303, `${base}/auth?social=pending${claimReturn}`)
            }
            throw new Error("Social sign-in failed")
        }

        if (route.length === 1 && ["code", "complete", "cancel"].includes(route[0]) && req.method === "POST") {
            if (!sameOrigin(req)) return res.status(403).json({ error: "Invalid sign-in request" })
            if (route[0] === "cancel") {
                setCookie(res, pendingCookie, "", 0)
                return res.status(200).json({ ok: true })
            }
            const pending = readPending(req.cookies[pendingCookie], base)
            const email = pending.email || req.body?.email
            if (!emailAddress(email)) return res.status(400).json({ error: "Enter a valid email address" })
            if (route[0] === "code") {
                const result = await dashboardRequest("get_code", { email })
                if (result.status === 429) return res.status(429).json({ error: "Please wait a minute before requesting another code." })
                if (!result.ok || result.data.error) throw new Error("Could not send verification code")
                return res.status(200).json({ ok: true, email })
            }
            if (typeof req.body?.code !== "string" || !/^\d{6}$/.test(req.body.code)) return res.status(400).json({ error: "Enter the six-digit code" })
            const result = await dashboardRequest("social/complete", { link_ticket: pending.ticket, email, code: req.body.code })
            if (!result.ok) {
                // DashboardAPI uses up the link ticket on any attempt, so a new code cannot finish this sign-in.
                setCookie(res, pendingCookie, "", 0)
                return res.status(400).json({ error: "The code could not be verified. Please sign in again.", restart: true })
            }
            saveAuth(res, result.data)
            return res.status(200).json({ return_url: pending.returnUrl })
        }
        res.setHeader("Allow", "GET, POST")
        return res.status(405).json({ error: "Invalid sign-in request" })
    } catch {
        if (base !== null && Array.isArray(req.query.route) && (req.query.route[1] === "start" || req.query.route[1] === "callback")) {
            const returnUrl = failedSignInReturnUrl(req, base)
            setCookie(res, stateCookie, "", 0)
            return res.redirect(303, `${base}/auth?social=error${returnUrl ? `&returnUrl=${encodeURIComponent(returnUrl)}` : ""}`)
        }
        return res.status(400).json({ error: "Social sign-in failed. Please sign in again.", restart: true })
    }
}

export const config = { api: { bodyParser: { sizeLimit: "16kb" } } }
