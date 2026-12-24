import type { NextApiRequest, NextApiResponse } from "next"
import { memberJoined, validWebhookSecret } from "@/lib/server/telegramBot"
import { onCustomerJoin } from "@/lib/server/telegramSupport"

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
        const join = memberJoined(req.body)
        if (join) {
            await onCustomerJoin(join.chatId, join.userId)
        }
        return res.status(200).end()
    } catch (error) {
        // Telegram retries failed deliveries. Never log the body, which may contain a private link.
        console.error("[telegram webhook] support invite failed", error instanceof Error ? error.message : "unknown error")
        return res.status(503).end()
    }
}
