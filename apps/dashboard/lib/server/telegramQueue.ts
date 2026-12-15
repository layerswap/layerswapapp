type PendingGroup = { inviteHash: string, chatId: number }
export type GroupCreation = {
    pending?: PendingGroup
    creationUnconfirmed?: boolean
}

export class TelegramBusyError extends Error {}

// Next can bundle the routes separately. Both must finish destroying the
// previous GramJS client before opening this process's next connection.
const runtime = globalThis as typeof globalThis & {
    telegramQueue?: Promise<void>
}

export function withTelegramQueue<T>(run: () => Promise<T>): Promise<T> {
    const task = (runtime.telegramQueue ?? Promise.resolve()).then(run)
    // A failed request still releases the queue for the next caller.
    runtime.telegramQueue = task.then(() => undefined, () => undefined)
    return task
}

const pendingGroups = new Map<number, PendingGroup>()
const unconfirmedUntil = new Map<number, number>()

export function hasPendingGroup(organizationId: number) {
    return pendingGroups.has(organizationId)
}

export function withGroupCreation<T>(organizationId: number, run: (state: GroupCreation) => Promise<T>) {
    return withTelegramQueue(async () => {
        if ((unconfirmedUntil.get(organizationId) ?? 0) > Date.now()) {
            throw new TelegramBusyError("Telegram creation outcome is unknown")
        }
        unconfirmedUntil.delete(organizationId)
        const state: GroupCreation = { pending: pendingGroups.get(organizationId) }
        try {
            return await run(state)
        } finally {
            if (state.pending) {
                pendingGroups.set(organizationId, state.pending)
            } else {
                pendingGroups.delete(organizationId)
                if (state.creationUnconfirmed) {
                    unconfirmedUntil.set(organizationId, Date.now() + 10 * 60_000)
                }
            }
        }
    })
}
