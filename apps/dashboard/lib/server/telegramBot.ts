import { timingSafeEqual } from "node:crypto"
import { z } from "zod"
import { basePath } from "./dashboardSession"

function webhookSecret(): string {
    const secret = process.env.TG_WEBHOOK_SECRET
    if (!secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) {
        throw new Error("Telegram webhook secret is not configured")
    }
    return secret
}

export function validWebhookSecret(header: string | string[] | undefined): boolean {
    const expected = Buffer.from(webhookSecret())
    if (typeof header !== "string") return false
    const received = Buffer.from(header)
    return expected.length === received.length && timingSafeEqual(expected, received)
}

async function botRequest(method: "getMe" | "getWebhookInfo" | "getChatAdministrators" | "leaveChat", body = {}): Promise<unknown> {
    const token = process.env.TG_JOIN_BOT_TOKEN
    if (!token) throw new Error("Telegram join bot is not configured")

    // The request URL contains the bot token. Never log it or forward fetch errors.
    try {
        const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(5000),
        })
        const data = await response.json()
        if (response.ok && data?.ok === true) return data.result
        // A queued update can arrive after the watcher has already left.
        if (method === "getChatAdministrators" && [400, 403].includes(response.status)
            && /bot is not a member|bot was kicked|chat not found/i.test(data?.description)) {
            return []
        }
    } catch {
        // Report only the method below.
    }
    throw new Error(`Telegram bot ${method} failed`)
}

const botSchema = z.object({
    id: z.number().int().positive(),
    username: z.string().min(1),
    is_bot: z.literal(true),
    can_join_groups: z.literal(true),
})

const webhookSchema = z.object({
    url: z.string(),
    allowed_updates: z.array(z.string()).optional(),
})

export class TelegramWebhookConfigurationError extends Error {}

export async function joinBotIdentity() {
    return botSchema.parse(await botRequest("getMe"))
}

// Don't issue a permanent invite if the bot isn't subscribed to joins.
export async function configuredJoinBot(dashboardHost: string) {
    webhookSecret()
    const [identity, registration] = await Promise.all([joinBotIdentity(), botRequest("getWebhookInfo")])
    const webhook = webhookSchema.parse(registration)
    const url = URL.canParse(webhook.url) ? new URL(webhook.url) : undefined
    const expectedUrl = `https://${dashboardHost}${basePath()}/api/telegram/webhook`
    if (url?.href !== expectedUrl || !webhook.allowed_updates?.includes("chat_member")) {
        console.error("[telegram] membership webhook mismatch", {
            expectedHost: dashboardHost,
            actualHost: url?.host || null,
        })
        throw new TelegramWebhookConfigurationError("Telegram support chat is unavailable on this dashboard address.")
    }
    if (!webhook.allowed_updates.includes("message")) {
        console.warn("[telegram] Re-register the webhook to enable recovery from missed joins")
    }
    return identity
}

export async function removeJoinBot(chatId: number): Promise<void> {
    await botRequest("leaveChat", { chat_id: chatId })
}

export const watcherRank = "Support bot"

const administratorSchema = z.object({
    status: z.enum(["creator", "administrator"]),
    user: z.object({ id: z.number().int().positive().safe(), is_bot: z.boolean().optional() }),
    custom_title: z.string().optional(),
})

// Check ownership before queuing work for the shared userbot.
export async function shouldHandleJoin(chatId: number, userbotId: string): Promise<boolean> {
    const result = await botRequest("getChatAdministrators", { chat_id: chatId })
    const admins = z.array(administratorSchema).parse(result)
    const creator = admins.find(admin => admin.status === "creator")
    if (creator && String(creator.user.id) === userbotId) return true

    // Telegram omits other bots by default. A conflicting watcher title may
    // indicate a misconfigured user ID. It never grants permission to invite.
    if (admins.some(admin => admin.user.is_bot && admin.custom_title === watcherRank)) {
        if (!creator) {
            throw new Error("Telegram has not confirmed the support group owner")
        }
        console.error("[telegram] unexpected creator for a marked support group, check TG_USERBOT_USER_ID", chatId)
        return false
    }
    if (!creator) return false

    await removeJoinBot(chatId).catch(() => console.warn("[telegram] could not leave foreign group", chatId))
    return false
}

const supergroup = z.object({ id: z.number().int().negative().safe(), type: z.literal("supergroup") })
const telegramUser = z.object({ id: z.number().int().positive().safe(), is_bot: z.boolean() })

const memberSchema = z.object({
    user: telegramUser,
    status: z.enum(["creator", "administrator", "member", "restricted", "left", "kicked"]),
    is_member: z.boolean().optional(),
}).refine(member => member.status !== "restricted" || member.is_member !== undefined)

const membershipUpdate = z.object({
    chat_member: z.object({
        chat: supergroup,
        old_chat_member: memberSchema,
        new_chat_member: memberSchema,
    }),
})

const groupMessage = z.object({
    message: z.object({
        chat: supergroup,
        from: telegramUser.optional(),
        sender_chat: z.never().optional(),
        new_chat_members: z.array(telegramUser).optional(),
        text: z.string().optional(),
        caption: z.string().optional(),
    }),
})

function isMember(member: z.infer<typeof memberSchema>): boolean {
    if (member.status === "restricted") return member.is_member === true
    return member.status !== "left" && member.status !== "kicked"
}

export function supportChatActivity(body: unknown) {
    const update = membershipUpdate.safeParse(body)
    if (update.success) {
        // 'from' is the actor, which can be an admin. Check the subject of the change.
        const { chat, old_chat_member: previous, new_chat_member: current } = update.data.chat_member
        if (current.user.is_bot || previous.user.id !== current.user.id) return
        if (isMember(previous) || !isMember(current)) return
        return { chatId: chat.id, userIds: [String(current.user.id)] }
    }

    // A join service message or a customer's question can recover a missed chat_member.
    const message = groupMessage.safeParse(body)
    if (!message.success) return
    const { chat, new_chat_members, from, text, caption } = message.data.message
    if (new_chat_members) {
        const userIds = new_chat_members.filter(user => !user.is_bot).map(user => String(user.id))
        if (userIds.length) return { chatId: chat.id, userIds }
    } else if (from && !from.is_bot && (text || caption)) {
        return { chatId: chat.id, userIds: [String(from.id)] }
    }
}
