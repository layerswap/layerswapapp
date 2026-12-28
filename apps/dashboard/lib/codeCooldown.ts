// Older DashboardAPI and dashboard builds return no timing information.
export const defaultCooldownSeconds = 60

export function cooldownSeconds(value: unknown): number {
    return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= defaultCooldownSeconds
        ? value : defaultCooldownSeconds
}
