import type { NextApiRequest, NextApiResponse } from "next"
import { supportChatActivity, validWebhookSecret } from "@/lib/server/telegramBot"
import { handleSupportChatActivity } from "@/lib/server/telegramSupport"

export const config = { maxDuration: 30 }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST")
        return res.status(405).end()
    }

    try {
        if (!validWebhookSecret(req.headers["x-telegram-bot-api-secret-token"])) {
            return res.status(403).end()
        }
        const activity = supportChatActivity(req.body)
        if (activity) {
            await handleSupportChatActivity(activity.chatId, activity.userIds)
        }
        return res.status(200).end()
    } catch (error) {
        // Telegram retries failed deliveries. Never log private links or message contents.
        console.error("[telegram webhook] support invite failed", error instanceof Error ? error.message : "unknown error")
        return res.status(503).end()
    }
}
