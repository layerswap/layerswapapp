// One-time deployment command. Telegram allows one webhook per bot.
const { TG_JOIN_BOT_TOKEN, TG_WEBHOOK_SECRET, NEXT_PUBLIC_APP_BASE_PATH = "" } = process.env
const origin = process.argv[2]
if (!origin || !URL.canParse(origin) || !origin.startsWith("https://") || new URL(origin).origin !== origin) {
    throw new Error("Pass the public dashboard origin, for example https://app.example.com")
}
if (!TG_JOIN_BOT_TOKEN || !TG_WEBHOOK_SECRET || !/^[A-Za-z0-9_-]{1,256}$/.test(TG_WEBHOOK_SECRET)) {
    throw new Error("Set TG_JOIN_BOT_TOKEN and TG_WEBHOOK_SECRET in the dashboard environment")
}
if (NEXT_PUBLIC_APP_BASE_PATH && !/^\/[a-zA-Z0-9/_-]+$/.test(NEXT_PUBLIC_APP_BASE_PATH)) {
    throw new Error("Invalid NEXT_PUBLIC_APP_BASE_PATH")
}

const url = `${origin}${NEXT_PUBLIC_APP_BASE_PATH}/api/telegram/webhook`
const result = await fetch(`https://api.telegram.org/bot${TG_JOIN_BOT_TOKEN}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Deliver joins serially so separate instances do not race to invite support.
    body: JSON.stringify({ url, max_connections: 1, allowed_updates: ["chat_member", "message"], secret_token: TG_WEBHOOK_SECRET }),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
}).then(response => response.json()).catch(() => undefined)

if (!result?.ok || !result.result) {
    throw new Error("Telegram webhook registration failed. Check the bot token and public HTTPS URL.")
}
console.log(`Registered Telegram membership and message updates at ${url}`)
