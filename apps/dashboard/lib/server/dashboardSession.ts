import type { ServerResponse } from "node:http"
import type { NextApiRequest, NextApiResponse } from "next"
import { cooldownSeconds } from "@/lib/codeCooldown"

export const sessionCookie = "dashboardSession"
// The JavaScript-readable cookie the token-based dashboard kept at the site root.
const legacyCookie = "dashboardAuthData"
const sessionPattern = /^dss_[A-Za-z0-9_-]{43}$/

type CookieResponse = Pick<ServerResponse, "getHeader" | "setHeader">

export function sessionToken(cookies: Partial<Record<string, string>>): string | undefined {
    const token = cookies[sessionCookie]
    return token && sessionPattern.test(token) ? token : undefined
}
function secureUrl(url: URL): boolean {
    return url.protocol === "https:" || url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
}
export function dashboardApi(): string {
    const url = new URL(process.env.NEXT_PUBLIC_DASHBOARD_API || "")
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash || !secureUrl(url))
        throw new Error("Invalid dashboard API")
    return url.origin
}
export function basePath(): string {
    const value = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""
    if (value && !/^\/[a-zA-Z0-9/_-]+$/.test(value)) throw new Error("Invalid base path")
    return value
}
function requestHost(req: NextApiRequest) {
    return req.headers["x-forwarded-host"] ?? req.headers.host
}
// This deployment's own origin, taken from the host the request was sent to. A browser can't set these
// headers on someone else's navigation, and a list or anything but a plain host is refused. `next dev`
// serves plain HTTP.
export function requestOrigin(req: NextApiRequest): string {
    const host = requestHost(req)
    if (typeof host !== "string" || !/^[a-z0-9.-]+(:\d+)?$/.test(host)) throw new Error("Invalid host")
    return `${process.env.NODE_ENV === "development" ? "http" : "https"}://${host}`
}
// Sign-in and writes must come from the dashboard's own pages. Browsers label every request with
// Sec-Fetch-Site, so this needs no configured address; browsers without it must send an Origin
// naming the host they called.
export function sameOrigin(req: NextApiRequest): boolean {
    const site = req.headers["sec-fetch-site"]
    if (site !== undefined) return site === "same-origin"
    const host = requestHost(req)
    try { return typeof host === "string" && new URL(req.headers.origin ?? "").host === host }
    catch { return false }
}

// `next dev` serves plain HTTP, where some browsers drop Secure cookies.
export function cookieAttributes(path: string, age: number): string {
    return `Path=${path}; Max-Age=${age}; SameSite=Lax; HttpOnly${process.env.NODE_ENV === "development" ? "" : "; Secure"}`
}
export function appendCookies(res: CookieResponse, ...cookies: string[]) {
    const previous = res.getHeader("Set-Cookie")
    const existing = Array.isArray(previous) ? previous.map(String) : previous ? [String(previous)] : []
    res.setHeader("Set-Cookie", [...existing, ...cookies])
}
// Scoped to the dashboard's base path, so other apps on the same host never receive the session.
function sessionCookies(token: string, age: number): string[] {
    return [`${sessionCookie}=${token}; ${cookieAttributes(basePath() || "/", age)}`, `${legacyCookie}=; ${cookieAttributes("/", 0)}`]
}
export function clearedSessionCookies(): string[] { return sessionCookies("", 0) }
export function saveSession(res: CookieResponse, data: Record<string, unknown>) {
    if (typeof data.access_token !== "string" || !sessionPattern.test(data.access_token)
        || data.token_type !== "Bearer" || typeof data.expires_in !== "number"
        || !Number.isInteger(data.expires_in) || data.expires_in <= 0 || data.expires_in > 28800)
        throw new Error("Invalid dashboard session")
    appendCookies(res, ...sessionCookies(data.access_token, data.expires_in))
}
export function clearSession(res: CookieResponse) { appendCookies(res, ...clearedSessionCookies()) }

export async function respondToCodeRequest(res: NextApiResponse, result: Response, socialEmail?: string) {
    const data = await result.json().catch(() => null)
    const header = result.headers.get("Retry-After")
    const seconds = cooldownSeconds(data?.retry_after_seconds ?? (header && /^\d+$/.test(header) ? Number(header) : undefined))
    if (result.status === 429) {
        res.setHeader("Retry-After", String(seconds))
        return res.status(429).json({
            retry_after_seconds: seconds,
            error: `You can request another code in ${seconds} ${seconds === 1 ? "second" : "seconds"}.`,
        })
    }
    if (socialEmail && (!result.ok || data?.error)) throw new Error("Could not send verification code")
    if (!result.ok) return res.status(result.status).json(data ?? { error: "Sign-in unavailable" })
    return res.status(200).json({ ok: true, retry_after_seconds: seconds, ...(socialEmail && { email: socialEmail }) })
}

export async function authRequest(path: string, token?: string, body?: unknown): Promise<Response> {
    return fetch(dashboardApi() + "/api/auth/" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000),
    })
}
