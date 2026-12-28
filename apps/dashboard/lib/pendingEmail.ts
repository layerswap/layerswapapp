import { defaultCooldownSeconds } from "./codeCooldown"
import { userAuthSchema } from "./validations/auth"

const key = "dashboard.pendingEmail"

// This tab can resume code entry without requesting a second email. Never persist the code.
export function savePendingEmail(email: string, retryAt: number) {
    try {
        sessionStorage.setItem(key, JSON.stringify({ email, retryAt }))
    } catch { /* Sign-in also works when storage is disabled. */ }
}

export function clearPendingEmail() {
    try {
        sessionStorage.removeItem(key)
    } catch { /* Storage is optional. */ }
}

export function readPendingEmail(): { email: string, retryAt: number } | undefined {
    try {
        const saved = sessionStorage.getItem(key)
        if (!saved) return
        const data = JSON.parse(saved)
        const email = userAuthSchema.safeParse(data)
        const remaining = data.retryAt - Date.now()
        if (email.success && Number.isSafeInteger(data.retryAt) && remaining > 0 && remaining <= defaultCooldownSeconds * 1000) {
            return { email: email.data.email, retryAt: data.retryAt }
        }
    } catch { /* Ignore invalid or inaccessible storage. */ }
    clearPendingEmail()
}
