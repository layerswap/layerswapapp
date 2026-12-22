import { getCache } from "@vercel/functions";

// The builder key's relayer quota is shared by all users. While it's exhausted, Polymarket
// resolves as disabled; the entry's TTL is the reset time, so routes come back on their own.
// Runtime Cache is per region and best effort: on cache errors the relayer stays the gate.

const PAUSE_KEY = "polymarket:relayer-quota-paused-until";
const QUOTA_EXCEEDED = /quota exceeded/i;
const RESETS_IN = /resets in (\d+) seconds?/i;
const FALLBACK_PAUSE_SECONDS = 600;
const MAX_PAUSE_SECONDS = 24 * 60 * 60;

/** Seconds to pause for, if `body` is the relayer's quota-exceeded error. */
export function quotaPauseSeconds(body: string): number | undefined {
    if (!QUOTA_EXCEEDED.test(body)) return undefined;
    const seconds = Number(body.match(RESETS_IN)?.[1]);
    if (!Number.isFinite(seconds) || seconds <= 0) return FALLBACK_PAUSE_SECONDS;
    return Math.min(Math.ceil(seconds), MAX_PAUSE_SECONDS);
}

export async function pausePolymarketRelayer(seconds: number): Promise<void> {
    try {
        await getCache().set(PAUSE_KEY, Date.now() + seconds * 1000, {
            ttl: seconds,
            name: "polymarket-relayer-quota",
        });
    } catch (e) {
        console.error("[polymarket/quota] failed to record the relayer pause", e);
    }
}

/** Seconds left until the relayer quota resets, or 0 when it isn't paused. */
export async function polymarketRelayerPauseRemaining(): Promise<number> {
    try {
        const pausedUntil = await getCache().get(PAUSE_KEY);
        if (typeof pausedUntil !== "number") return 0;
        return Math.max(0, Math.ceil((pausedUntil - Date.now()) / 1000));
    } catch (e) {
        console.error("[polymarket/quota] failed to read the relayer pause", e);
        return 0;
    }
}
