import { Redis } from "@upstash/redis"

let client: Redis | null = null

function getRedis(): Redis | null {
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
        return null
    }
    if (!client) {
        client = Redis.fromEnv()
    }
    return client
}

export async function rateLimitHit(key: string, ttlSeconds: number): Promise<boolean> {
    const redis = getRedis()
    if (!redis) {
        if (process.env.NODE_ENV !== "production") {
            console.warn("[rateLimit] KV_REST_API_* not set — skipping rate limit")
        }
        return false
    }
    const result = await redis.set(key, 1, { nx: true, ex: ttlSeconds })
    return result !== "OK"
}
