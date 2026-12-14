import type { NextApiRequest, NextApiResponse } from "next"
import { z } from "zod"
import { appendCookies, basePath, cookieAttributes } from "./dashboardSession"

const providers = ["0X", "JUPITER", "OPENOCEAN", "1INCH", "PARASWAP"] as const
const preferenceSchema = z.object({
    preferred_provider: z.enum(providers).nullable(),
    price_tolerance_bps: z.number().int().min(0).max(20).nullable(),
    extra_wait_ms: z.number().int().min(0).max(500).nullable(),
}).refine(value => value.preferred_provider === null
    ? value.price_tolerance_bps === null && value.extra_wait_ms === null
    : value.price_tolerance_bps !== null && value.extra_wait_ms !== null)

function readPreference(raw: string | undefined) {
    try {
        const result = preferenceSchema.safeParse(JSON.parse(raw || "null"))
        return result.success ? result.data : undefined
    } catch { return undefined }
}

export async function providerPreview(req: NextApiRequest, res: NextApiResponse, parts: string[], body?: Buffer): Promise<boolean> {
    if (!/^organizations\/\d+\/apps\/\d+\/swap-provider-preference$/.test(parts.join("/"))) return false

    const cookieName = `layerswapProviderPreview_${parts[1]}_${parts[3]}`
    let preference = readPreference(req.cookies[cookieName]) ?? {
        preferred_provider: "0X", price_tolerance_bps: 5, extra_wait_ms: 200,
    }
    const method = req.method || "GET"
    if (method === "PUT") {
        const update = readPreference(body?.toString("utf8"))
        if (!update) {
            res.status(400).json({ error: "Invalid provider or limits" })
            return true
        }
        preference = update
        // Keep demo saves in this browser, independent of Vercel function instances.
        const path = `${basePath()}/api/backend/${parts.join("/")}`
        appendCookies(res, `${cookieName}=${encodeURIComponent(JSON.stringify(preference))}; ${cookieAttributes(path, 28800)}`)
    } else if (method !== "GET") {
        res.status(405).end()
        return true
    }
    await new Promise(resolve => setTimeout(resolve, 600))
    res.status(200).json({ data: {
        ...preference,
        is_configured: true,
        available_providers: [...providers],
        price_tolerance_bps_range: { minimum: 0, default: 5, maximum: 20 },
        extra_wait_ms_range: { minimum: 0, default: 0, maximum: 500 },
    } })
    return true
}
