import type { NextApiRequest, NextApiResponse } from "next"
import { dashboardApi } from "@/lib/server/dashboardSession"

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store")
    if (req.method !== "GET") return res.setHeader("Allow", "GET").status(405).end()
    const value = req.query.address
    const addresses = Array.isArray(value) ? value : value ? [value] : []
    if (!addresses.length || addresses.length > 20 || addresses.some(a => !/^0x[0-9a-f]{40}$/i.test(a))) {
        return res.status(400).end()
    }
    try {
        const url = new URL("/api/integrator-fees/pending", dashboardApi())
        for (const address of addresses) url.searchParams.append("address", address)
        const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000) })
        if (!response.ok) return res.status(response.status).end()
        return res.status(200).json(await response.json())
    } catch {
        return res.status(502).end()
    }
}
