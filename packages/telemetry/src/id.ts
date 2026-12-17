/** A UUID when the platform provides one; otherwise a time-seeded fallback. */
export function createId(): string {
    return globalThis.crypto?.randomUUID?.()
        || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
