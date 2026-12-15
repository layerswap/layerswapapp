import type { NextApiRequest, NextApiResponse } from "next"
import { dashboardApi, requestOrigin, sameOrigin, sessionToken } from "@/lib/server/dashboardSession"
import { TelegramWebhookConfigurationError } from "@/lib/server/telegramBot"
import { hasPendingGroup, TelegramBusyError, withGroupCreation } from "@/lib/server/telegramQueue"
import { createSupportGroup, reconcilePendingGroup, telegramConfig, TelegramUserbotIdentityError } from "@/lib/server/telegramSupport"

export const config = {
    maxDuration: 30,
}

type CreateChatResponse = { invite_hash: string } | { error: string }

const creatingGroups = new Set<number>()

class HttpError extends Error {
    constructor(public readonly status: number, message: string) {
        super(message)
    }
}

type AuthContext = { token: string }

function authenticate(req: NextApiRequest): AuthContext {
    if (!sameOrigin(req)) throw new HttpError(403, "invalid origin")
    const token = sessionToken(req.cookies)
    if (!token) throw new HttpError(401, "missing session")
    return { token }
}

type OrgContext = { organizationId: number; organizationName: string }

function parseOrgBody(req: NextApiRequest): OrgContext {
    const body = (req.body ?? {}) as { organization_id?: unknown; organization_name?: unknown }
    const organizationId = Number(body.organization_id)
    const organizationName = typeof body.organization_name === "string" ? body.organization_name.trim() : ""
    if (!Number.isInteger(organizationId) || organizationId <= 0 || !organizationName) {
        throw new HttpError(400, "organization_id and organization_name are required")
    }
    return { organizationId, organizationName }
}

function inviteHash(value: unknown): string | undefined {
    return typeof value === "string" && /^\+[A-Za-z0-9_-]+$/.test(value) ? value : undefined
}

async function readOrganization(url: string, token: string, organizationId: number) {
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
    })
    if (response.status === 401) throw new HttpError(401, "sign in required")
    if (response.status === 403 || response.status === 404) throw new HttpError(403, "organization access required")
    if (!response.ok) throw new HttpError(503, "dashboard unavailable")
    const organization = (await response.json()).data
    if (organization?.id !== organizationId || typeof organization.name !== "string") {
        throw new HttpError(403, "organization access required")
    }
    const hash = inviteHash(organization.telegram_group_invite_hash)
    if (organization.telegram_group_invite_hash && !hash) throw new HttpError(502, "invalid chat link")
    return { name: organization.name as string, hash }
}

async function persistInviteHash(url: string, token: string, organizationId: number, candidate: string) {
    try {
        await fetch(`${url}/telegram_group`, {
            method: "PUT",
            redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ invite_hash: candidate }),
        })
    } catch {
        // The write may have committed even when the response was lost.
    }

    // The PUT returns no invite. Read back the organization to find the saved link.
    const saved = await readOrganization(url, token, organizationId).catch(() => undefined)
    if (saved?.hash) return saved.hash

    // An empty read cannot prove that an in-flight write will fail. Keep this group for retry.
    console.warn("[telegram create-chat] invite save not confirmed", organizationId)
    throw new HttpError(503, "Your chat is being set up. Please try again shortly.")
}

function mapError(err: unknown): HttpError {
    if (err instanceof HttpError) return err
    if (err instanceof TelegramWebhookConfigurationError) return new HttpError(503, err.message)
    if (err instanceof TelegramUserbotIdentityError) {
        console.error("[telegram create-chat]", err.message)
        return new HttpError(503, "Telegram support account is unavailable.")
    }
    if (err instanceof TelegramBusyError) {
        return new HttpError(503, "Support chat is busy. Please try again shortly.")
    }
    const message = err instanceof Error ? err.message : String(err)
    if (/AUTH_KEY_UNREGISTERED|AUTH_KEY_DUPLICATED|SESSION_REVOKED|SESSION_EXPIRED|Telegram connection failed/i.test(message)) {
        return new HttpError(503, "telegram session unavailable")
    }
    if ((err instanceof Error && "code" in err && err.code === 420) || /FLOOD_WAIT/i.test(message)) {
        return new HttpError(503, "telegram rate-limited, try again shortly")
    }
    console.error("[telegram create-chat]", message)
    return new HttpError(500, "failed to create chat")
}

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<CreateChatResponse>,
) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST")
        return res.status(405).json({ error: "method not allowed" })
    }

    try {
        const auth = authenticate(req)
        const org = parseOrgBody(req)
        const url = `${dashboardApi()}/api/organizations/${org.organizationId}`
        // Verify membership before contending for the shared Telegram session.
        const organization = await readOrganization(url, auth.token, org.organizationId)
        if (organization.hash) {
            // A previous request may have timed out just before the write committed.
            // Cleanup is optional here. A confirmed organization link is always usable.
            const saved = organization.hash
            if (hasPendingGroup(org.organizationId)) {
                await withGroupCreation(org.organizationId, state => reconcilePendingGroup(state, saved))
                    .catch(() => console.warn("[telegram] pending cleanup deferred", org.organizationId))
            }
            return res.status(200).json({ invite_hash: saved })
        }

        if (creatingGroups.has(org.organizationId)) {
            throw new HttpError(429, "Your support chat is being created. Please try again shortly.")
        }
        creatingGroups.add(org.organizationId)
        try {
            const canonicalHash = await withGroupCreation(org.organizationId, async state => {
                // Another instance may have saved the invite while this request was queued.
                const current = await readOrganization(url, auth.token, org.organizationId)
                if (current.hash) {
                    await reconcilePendingGroup(state, current.hash)
                    return current.hash
                }

                const env = { ...telegramConfig(), dashboardHost: new URL(requestOrigin(req)).host }
                return createSupportGroup(env, current.name, state, hash =>
                    persistInviteHash(url, auth.token, org.organizationId, hash),
                )
            })
            return res.status(200).json({ invite_hash: canonicalHash })
        } finally {
            creatingGroups.delete(org.organizationId)
        }
    } catch (err) {
        const httpErr = mapError(err)
        return res.status(httpErr.status).json({ error: httpErr.message })
    }
}
