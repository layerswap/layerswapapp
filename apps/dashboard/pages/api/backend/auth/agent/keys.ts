import type { NextApiRequest, NextApiResponse } from "next"
import { authRequest, clearSession, sameOrigin, sessionToken } from "@/lib/server/dashboardSession"

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "private, no-store")
    if (req.method !== "GET" && req.method !== "POST") {
        res.setHeader("Allow", "GET, POST")
        return res.status(405).end()
    }
    if (req.method === "POST" && !sameOrigin(req)) return res.status(403).json({ error: { message: "Invalid origin" } })
    const token = sessionToken(req.cookies)
    if (!token) return res.status(401).json({ error: { message: "Sign in required" } })
    try {
        const response = await authRequest("agent/keys", token, req.method === "POST" ? {} : undefined)
        if (response.status === 401) clearSession(res)
        const result = await response.json()
        if (!response.ok)
            return res.status(response.status).json({ error: { message: result.error_description || "Your request failed. Please try again." } })
        if (req.method === "GET") {
            if (typeof result.has_agent_key !== "boolean") throw new Error("Missing key status")
            return res.status(200).json({ data: { has_agent_key: result.has_agent_key } })
        }
        if (typeof result.agent_key !== "string") throw new Error("Missing agent key")
        return res.status(200).json({ data: { agent_key: result.agent_key } })
    } catch {
        return res.status(502).json({ error: { message: "Dashboard service unavailable. Please try again." } })
    }
}
