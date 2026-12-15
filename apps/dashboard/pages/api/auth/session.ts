import type { NextApiRequest, NextApiResponse } from "next"
import { authRequest, clearSession, sameOrigin, saveSession, sessionToken } from "@/lib/server/dashboardSession"

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "private, no-store")
    try {
        const token = sessionToken(req.cookies)
        if (req.method === "GET") {
            if (!token) return res.status(401).json({ error: "Sign in required" })
            const result = await authRequest("me", token)
            if (result.status === 401) clearSession(res)
            return res.status(result.status).json(await result.json().catch(() => ({ error: "Session unavailable" })))
        }
        if (req.method !== "POST") return res.status(405).end()
        if (!sameOrigin(req)) return res.status(403).json({ error: "Invalid origin" })
        const action = req.body?.action
        if (action === "logout") {
            if (token) {
                const result = await authRequest("logout", token, {})
                if (!result.ok && result.status !== 401) return res.status(503).json({ error: "Logout unavailable. Please retry." })
            }
            clearSession(res)
            return res.status(200).json({ ok: true })
        }
        if (action !== "code" && action !== "login") return res.status(400).json({ error: "Invalid action" })
        if (typeof req.body.email !== "string" || req.body.email.length > 256) return res.status(400).json({ error: "Invalid email" })
        const result = await authRequest(action === "code" ? "get_code" : "email/login", undefined,
            { email: req.body.email, ...(action === "login" ? { code: req.body.code } : {}) })
        if (result.status === 429) return res.status(429).json({ error: "Please wait a minute before requesting another code." })
        if (!result.ok) return res.status(result.status).json(await result.json().catch(() => ({ error: "Sign-in unavailable" })))
        if (action === "code") return res.status(200).json({ ok: true })
        saveSession(res, await result.json())
        return res.status(200).json({ email: req.body.email })
    } catch { return res.status(503).json({ error: "Authentication unavailable" }) }
}
export const config = { api: { bodyParser: { sizeLimit: "16kb" } } }
