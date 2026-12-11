// @vitest-environment node
import type { NextApiRequest, NextApiResponse } from "next"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ telegram: vi.fn(), rate: vi.fn(async () => false) }))
vi.mock("module", () => ({ createRequire: () => (name: string) => name === "telegram"
    ? { TelegramClient: mocks.telegram, Api: {} }
    : name === "telegram/sessions" ? { StringSession: class {} } : (value: string) => value }))
vi.mock("@/lib/server/rateLimit", () => ({ rateLimitHit: mocks.rate }))
import handler from "@/pages/api/telegram/create-chat"

beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("NEXT_PUBLIC_DASHBOARD_API", "https://api.test")
    vi.stubEnv("TG_USERBOT_API_ID", "1")
    vi.stubEnv("TG_USERBOT_API_HASH", "fixture")
    vi.stubEnv("TG_USERBOT_SESSION", "fixture")
    vi.stubEnv("TG_SUPPORT_TEAM_USER_IDS", "1")
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each([401, 403, 500, 200])("checks server session and membership before Telegram or limits (%s)", async status => {
    // A successful HTTP response with the wrong organization must also be refused.
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ data: { id: 99, name: "Another tenant" } }), { status }))
    vi.stubGlobal("fetch", fetcher)
    const req = { method: "POST", headers: { "sec-fetch-site": "same-origin" },
        cookies: { dashboardSession: "dss_" + "a".repeat(43) },
        body: { organization_id: 42, organization_name: "Spoofed" } } as unknown as NextApiRequest
    const res = { statusCode: 0, status(code: number) { this.statusCode = code; return this }, json() { return this } }
    await handler(req, res as unknown as NextApiResponse)
    expect(res.statusCode).toBe(status === 401 ? 401 : status === 500 ? 503 : 403)
    expect(mocks.telegram).not.toHaveBeenCalled()
    expect(mocks.rate).not.toHaveBeenCalled()
})
