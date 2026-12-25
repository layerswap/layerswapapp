import type { NextApiRequest, NextApiResponse } from "next"
import { clearSession, dashboardApi, sameOrigin, sessionToken } from "@/lib/server/dashboardSession"

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "private, no-store")
    try {
        const parts = req.query.path
        if (!Array.isArray(parts) || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p)))
            return res.status(404).json({ error: "Not found" })
        const integratorFees = parts.length === 2 && parts[0] === "integrator-fees" && ["pending", "claimed"].includes(parts[1])
        if (!integratorFees && !["organizations", "tracked-addresses"].includes(parts[0]))
            return res.status(404).json({ error: "Not found" })
        const method = req.method || "GET"
        if (integratorFees && method !== "GET") {
            res.setHeader("Allow", "GET")
            return res.status(405).end()
        }
        if (!["GET", "POST", "PUT", "DELETE", "PATCH"].includes(method)) return res.status(405).end()
        if (method !== "GET" && !sameOrigin(req)) return res.status(403).json({ error: "Invalid origin" })
        // Only the create-chat route should publish a permanent Telegram invite.
        if (method === "PUT" && parts.length === 3 && parts[2].toLowerCase() === "telegram_group") {
            return res.status(403).json({ error: "Use the support chat flow" })
        }
        const token = sessionToken(req.cookies)
        if (!token) return res.status(401).json({ error: "Sign in required" })
        const url = new URL(dashboardApi() + "/api/" + parts.join("/"))
        for (const [key, value] of Object.entries(req.query)) {
            if (key === "path") continue
            for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) url.searchParams.append(key, item)
        }
        let body: Buffer | undefined
        if (method !== "GET") {
            const chunks: Buffer[] = []; let size = 0
            for await (const chunk of req) {
                const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
                size += buffer.length
                if (size > 5 * 1024 * 1024) return res.status(413).json({ error: "Request too large" })
                chunks.push(buffer)
            }
            body = Buffer.concat(chunks)
        }
        const response = await fetch(url, { method,
            headers: { Authorization: `Bearer ${token}`, ...(req.headers["content-type"] ? { "Content-Type": req.headers["content-type"] } : {}) },
            body: body ? new Uint8Array(body).buffer : undefined, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) })
        if (response.status === 401) clearSession(res)
        const retryAfter = response.headers.get("retry-after")
        if (response.status === 503 && retryAfter) res.setHeader("Retry-After", retryAfter)
        const contentType = response.headers.get("content-type")
        if (contentType) res.setHeader("Content-Type", contentType)
        return res.status(response.status).send(Buffer.from(await response.arrayBuffer()))
    } catch { return res.status(502).json({ error: "Dashboard service unavailable" }) }
}
export const config = { api: { bodyParser: false, responseLimit: "8mb" } }
