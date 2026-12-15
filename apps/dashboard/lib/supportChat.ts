import type { Organization } from "@/lib/layerSwapApiClient"
import { telemetry } from "@/lib/telemetry"

export type SupportChatResult =
    | { ok: true; inviteHash: string }
    | { ok: false; status: number; error?: string }

export const supportChatFallbackError = "Couldn't open a support chat. Please try again later."

/** Invite hashes are stored without the host, e.g. `+abcDef123`. */
export function telegramInviteUrl(inviteHash: string): string {
    return `https://t.me/${inviteHash}`
}

function errorMessage(error: unknown): string | undefined {
    const message = typeof error === "string"
        ? error
        : error && typeof error === "object" && "message" in error
            ? error.message
            : undefined
    return typeof message === "string" && message.trim() ? message : undefined
}

/**
 * Asks the dashboard to create the organization's Telegram support group, or to return the one it
 * already has. The route checks the session cookie, which page scripts cannot read, so a signed-out
 * caller learns about it from a 401. A network failure resolves as status 0.
 */
export async function requestSupportChat(organization: Pick<Organization, "id" | "name">): Promise<SupportChatResult> {
    const finish = telemetry.startOperation("support_chat", { organization_id: organization.id })
    const result = await createSupportChat(organization)
    finish(result.ok ? "succeeded" : "failed", result.ok ? undefined : { http_status: result.status || undefined, reason_code: result.status ? "http_error" : "network_error" })
    return result
}

async function createSupportChat(organization: Pick<Organization, "id" | "name">): Promise<SupportChatResult> {
    try {
        const basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH ?? ""
        const res = await fetch(`${basePath}/api/telegram/create-chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                organization_id: organization.id,
                organization_name: organization.name,
            }),
        })
        const payload: unknown = await res.json().catch(() => null)
        const data = payload && typeof payload === "object"
            ? payload as { invite_hash?: unknown; error?: unknown }
            : {}
        const inviteHash = typeof data.invite_hash === "string" ? data.invite_hash.trim() : undefined
        if (res.ok && inviteHash) return { ok: true, inviteHash }
        return { ok: false, status: res.status, error: errorMessage(data.error) }
    } catch {
        return { ok: false, status: 0 }
    }
}
