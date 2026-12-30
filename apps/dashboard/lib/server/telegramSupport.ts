import { createRequire } from "module"
import type { TelegramClient as TelegramClientType, Api as ApiType } from "telegram"
import type bigIntType from "big-integer"
import { withTelegramQueue, type GroupCreation } from "./telegramQueue"
import { configuredJoinBot, joinBotIdentity, removeJoinBot, shouldHandleJoin, watcherRank } from "./telegramBot"

// Use one CommonJS module identity for GramJS's internal instanceof checks.
const nodeRequire = createRequire(import.meta.url)
const { TelegramClient, Api } = nodeRequire("telegram") as typeof import("telegram")
const { StringSession } = nodeRequire("telegram/sessions") as typeof import("telegram/sessions")
const bigInt = nodeRequire("big-integer") as typeof bigIntType
export class TelegramUserbotIdentityError extends Error {}

export function telegramConfig() {
    const apiId = Number(process.env.TG_USERBOT_API_ID)
    const apiHash = process.env.TG_USERBOT_API_HASH
    const session = process.env.TG_USERBOT_SESSION
    const userbotId = process.env.TG_USERBOT_USER_ID?.trim()
    if (!userbotId || !/^[1-9]\d*$/.test(userbotId) || !Number.isSafeInteger(Number(userbotId))) {
        throw new TelegramUserbotIdentityError("TG_USERBOT_USER_ID is missing or invalid")
    }
    const teamIds = process.env.TG_SUPPORT_TEAM_USER_IDS?.split(",").map(id => id.trim()).filter(Boolean)
    const supportTeamIds = [...new Set(teamIds)]
    const validTeam = supportTeamIds.length > 0 && supportTeamIds.every(id =>
        /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) && id !== userbotId,
    )
    if (!apiId || !apiHash || !session || !validTeam) {
        throw new Error("Telegram userbot or support team is not configured")
    }
    return { apiId, apiHash, session, userbotId, supportTeamIds }
}

type TelegramConfig = ReturnType<typeof telegramConfig>

async function withUserbot<T>(config: TelegramConfig, run: (client: TelegramClientType) => Promise<T>): Promise<T> {
    const client = new TelegramClient(new StringSession(config.session), config.apiId, config.apiHash, {
        connectionRetries: 2,
        // GramJS retries server errors by default. CreateChannel has no idempotency key.
        requestRetries: 1,
        floodSleepThreshold: 0,
    })
    try {
        if (!await client.connect()) throw new Error("Telegram connection failed")
        if ((await client.getMe()).id.toString() !== config.userbotId) {
            throw new TelegramUserbotIdentityError("Telegram session does not match TG_USERBOT_USER_ID")
        }
        return await run(client)
    } finally {
        await client.destroy().catch(() => console.warn("[telegram] client cleanup failed"))
    }
}

async function inviteUsers(
    client: TelegramClientType,
    channel: ApiType.InputPeerChannel,
    users: ApiType.TypeEntityLike[],
) {
    const result = await client.invoke(new Api.channels.InviteToChannel({ channel, users }))
    if (result.missingInvitees.length > 0) {
        throw new Error("Telegram could not add all invitees")
    }
}

async function createGroup(client: TelegramClientType, organizationName: string) {
    const created = await client.invoke(new Api.channels.CreateChannel({
        megagroup: true,
        title: `Layerswap Team <> ${organizationName}`,
        about: "",
    }))
    const channel = "chats" in created && created.chats.find(chat => chat.className === "Channel")
    if (!channel || !channel.accessHash || !channel.megagroup || !channel.creator) {
        throw new Error("Telegram did not return a new supergroup")
    }
    return new Api.InputPeerChannel({ channelId: channel.id, accessHash: channel.accessHash })
}

async function configureGroup(client: TelegramClientType, channel: ApiType.InputPeerChannel, bot: ApiType.User) {
    // Let support see a message the customer sends while the webhook is still running.
    try {
        await client.invoke(new Api.channels.TogglePreHistoryHidden({ channel, enabled: false }))
    } catch (error) {
        if (!(error instanceof Error && error.message.includes("CHAT_NOT_MODIFIED"))) throw error
    }

    await inviteUsers(client, channel, [bot])
    await client.invoke(new Api.channels.EditAdmin({
        channel,
        userId: bot,
        // Telegram requires admin status to deliver chat_member, with no extra rights needed.
        adminRights: new Api.ChatAdminRights({ other: true }),
        rank: watcherRank,
    }))

    const invite = await client.invoke(new Api.messages.ExportChatInvite({ peer: channel }))
    const match = "link" in invite && invite.link.match(/^https:\/\/t\.me\/(\+[a-zA-Z0-9_-]+)$/)
    if (!match) throw new Error("Unexpected Telegram invite URL")
    return match[1]
}

async function prepareGroup(
    client: TelegramClientType,
    organizationName: string,
    bot: ApiType.User,
    state: GroupCreation,
) {
    // A lost reply can leave a group even if we never receive its ID.
    state.creationUnconfirmed = true
    const channel = await createGroup(client, organizationName).catch(error => {
        if (error instanceof Error && "code" in error && error.code === 420) {
            state.creationUnconfirmed = false
        }
        throw error
    })
    try {
        const inviteHash = await configureGroup(client, channel, bot)
        return { channel, inviteHash }
    } catch (error) {
        // The new group has never been shared.
        try {
            await client.invoke(new Api.channels.DeleteChannel({ channel }))
            state.creationUnconfirmed = false
        } catch {
            console.warn("[telegram] group cleanup unconfirmed", channel.channelId.toString())
        }
        throw error
    }
}

// A saved invite can appear after the reconciliation read timed out. Only
// remove a losing candidate if it is still a pending group owned by this login.
export async function reconcilePendingGroup(state: GroupCreation, savedHash: string) {
    const pending = state.pending
    if (!pending) return

    if (pending.inviteHash !== savedHash) {
        const config = telegramConfig()
        await withUserbot(config, async client => {
            const channel = await ownedGroup(client, pending.chatId)
            if (!channel || !await hasJoinBot(client, channel, config.userbotId)) {
                console.warn("[telegram] could not verify unused group", pending.chatId)
                return
            }
            await client.invoke(new Api.channels.DeleteChannel({ channel }))
            state.pending = undefined
        }).catch(() => console.warn("[telegram] could not remove unused group", pending.chatId))
        return
    }
    state.pending = undefined
}

// Retry an unconfirmed PUT with the same invite, even if the first read still shows no link.
export async function createSupportGroup(
    config: TelegramConfig & { dashboardHost: string },
    organizationName: string,
    state: GroupCreation,
    persistInvite: (hash: string) => Promise<string>,
): Promise<string> {
    const bot = await configuredJoinBot(config.dashboardHost)
    if (state.pending) {
        const winner = await persistInvite(state.pending.inviteHash)
        await reconcilePendingGroup(state, winner)
        return winner
    }

    return withUserbot(config, async client => {
        const watcher = await client.getEntity(`@${bot.username}`)
        if (watcher.className !== "User" || !watcher.bot || watcher.id.toString() !== String(bot.id)) {
            throw new Error("Telegram join bot identity mismatch")
        }
        const { channel, inviteHash } = await prepareGroup(client, organizationName, watcher, state)
        state.pending = { inviteHash, chatId: -1_000_000_000_000 - channel.channelId.toJSNumber() }
        state.creationUnconfirmed = false
        const canonicalHash = await persistInvite(inviteHash)
        if (canonicalHash !== inviteHash) {
            try {
                await client.invoke(new Api.channels.DeleteChannel({ channel }))
            } catch {
                console.warn("[telegram] could not remove unused group", channel.channelId.toString())
                return canonicalHash
            }
        }
        state.pending = undefined
        return canonicalHash
    })
}

async function resolveSupportUsers(client: TelegramClientType, ids: string[]) {
    const users = new Map<string, ApiType.InputPeerUser>()
    // ownedGroup has already populated the session cache with at least the first page.
    await Promise.all(ids.map(async id => {
        try {
            const user = await client.getInputEntity(bigInt(id))
            if (user.className === "InputPeerUser" && user.userId.toString() === id) users.set(id, user)
        } catch (error) {
            if (!(error instanceof Error && /Could not find the input entity|USER_ID_INVALID/.test(error.message))) {
                throw error
            }
        }
    }))

    if (users.size !== ids.length) {
        const missing = new Set(ids.filter(id => !users.has(id)))
        for await (const { inputEntity } of client.iterDialogs({})) {
            if (inputEntity.className !== "InputPeerUser") continue
            const id = inputEntity.userId.toString()
            if (missing.delete(id)) users.set(id, inputEntity)
            if (!missing.size) break
        }
    }

    // Preserve the configured order. The first user becomes the support admin.
    return ids.map(id => {
        const user = users.get(id)
        if (!user) throw new Error("Cannot resolve Telegram support user")
        return user
    })
}

async function supportRole(
    client: TelegramClientType,
    channel: ApiType.InputPeerChannel,
    user: ApiType.InputPeerUser,
): Promise<"absent" | "member" | "admin"> {
    try {
        const { participant } = await client.invoke(new Api.channels.GetParticipant({ channel, participant: user }))
        if (participant.className === "ChannelParticipantLeft") return "absent"
        if (participant.className === "ChannelParticipantBanned" && participant.left) return "absent"

        if (participant.className !== "ChannelParticipantAdmin" && participant.className !== "ChannelParticipant") {
            throw new Error("Unexpected Telegram support participant")
        }
        if (!participant.userId.equals(user.userId)) {
            throw new Error("Telegram support participant ID mismatch")
        }
        return participant.className === "ChannelParticipantAdmin" ? "admin" : "member"
    } catch (error) {
        if (error instanceof Error && error.message.includes("USER_NOT_PARTICIPANT")) return "absent"
        throw error
    }
}

async function addSupport(
    client: TelegramClientType,
    channel: ApiType.InputPeerChannel,
    supportTeamIds: string[],
) {
    const users = await resolveSupportUsers(client, supportTeamIds)
    // A previous delivery may have completed part of the handoff.
    const readRoles = () => Promise.all(users.map(user => supportRole(client, channel, user)))
    let roles = await readRoles()
    const missing = users.filter((_, index) => roles[index] === "absent")
    if (missing.length) {
        await inviteUsers(client, channel, missing)
        // A successful invite is not proof of membership. Keep both accounts in
        // the group and let Telegram retry the webhook until support is visible.
        roles = await readRoles()
        if (roles.includes("absent")) {
            throw new Error("Telegram has not confirmed support membership")
        }
    }

    const primary = users[0]
    if (roles[0] !== "admin") {
        await client.invoke(new Api.channels.EditAdmin({
            channel,
            userId: primary,
            adminRights: new Api.ChatAdminRights({
                changeInfo: true,
                deleteMessages: true,
                banUsers: true,
                inviteUsers: true,
                pinMessages: true,
                manageCall: true,
            }),
            rank: "Support",
        }))
        if (await supportRole(client, channel, primary) !== "admin") {
            throw new Error("Telegram has not confirmed the support admin")
        }
    }
}

async function verifyNextOwner(client: TelegramClientType, channel: ApiType.InputPeerChannel, supportAdminId: string) {
    // GramJS 2.26 predates messages.getFutureChatCreatorAfterLeave#3b7d0ea6 peer:InputPeer = User.
    // Use its generic request wrapper and User decoder until the method is generated.
    // https://core.telegram.org/method/messages.getFutureChatCreatorAfterLeave
    const query = {
        getBytes() {
            const method = Buffer.alloc(4)
            method.writeUInt32LE(0x3b7d0ea6)
            return Buffer.concat([method, channel.getBytes()])
        },
    }
    const nextOwner = await client.invoke(new Api.InvokeWithoutUpdates({ query }))
    if (!(nextOwner instanceof Api.User) || nextOwner.bot || nextOwner.deleted || nextOwner.id.toString() !== supportAdminId) {
        throw new Error("Telegram has not selected the support admin as the next owner")
    }
}

async function leaveGroup(client: TelegramClientType, channel: ApiType.InputPeerChannel) {
    await client.invoke(new Api.channels.LeaveChannel({ channel })).catch(() => {
        console.warn("[telegram] userbot could not leave", channel.channelId.toString())
    })
}

// A webhook has a Bot API chat ID but no dashboard session. Resolve the
// MTProto access hash from the owner's dialogs, including older groups.
async function ownedGroup(client: TelegramClientType, chatId: number) {
    const channelId = -chatId - 1_000_000_000_000
    if (channelId <= 0) return
    for await (const { entity } of client.iterDialogs({})) {
        if (entity?.className !== "Channel" || entity.id.toJSNumber() !== channelId) continue
        if (!entity.creator || !entity.megagroup || entity.left) return
        if (!entity.accessHash) break
        return new Api.InputPeerChannel({ channelId: entity.id, accessHash: entity.accessHash })
    }
    // The Bot API may see the join before the new group appears in the owner's dialogs.
    throw new Error("Telegram group is not yet available in the owner's dialogs")
}

// The dedicated bot is an admin only while support is pending. Check its
// promotion by this userbot, so an unrelated group cannot summon the team.
async function hasJoinBot(client: TelegramClientType, channel: ApiType.InputPeerChannel, creatorId: string) {
    const [bot, admins] = await Promise.all([
        joinBotIdentity(),
        client.invoke(new Api.channels.GetParticipants({
            channel, filter: new Api.ChannelParticipantsAdmins(), offset: 0, limit: 200, hash: bigInt.zero,
        })),
    ])
    // An owned group has at least its creator. An empty list cannot confirm that the watcher left.
    if (!("participants" in admins) || admins.participants.length === 0) {
        throw new Error("Could not check Telegram admins")
    }
    return admins.participants.some(admin =>
        admin.className === "ChannelParticipantAdmin"
        && admin.userId.toString() === String(bot.id)
        && admin.promotedBy.toString() === creatorId
        && admin.rank === watcherRank,
    )
}

const handlingJoins = new Set<number>()

export async function handleSupportChatActivity(chatId: number, userIds: string[]): Promise<void> {
    const config = telegramConfig()
    if (userIds.every(id => id === config.userbotId)) return
    if (!await shouldHandleJoin(chatId, config.userbotId)) return

    // Ask Telegram to retry a concurrent delivery if the first one fails.
    if (handlingJoins.has(chatId)) throw new Error("Join in progress")
    handlingJoins.add(chatId)
    try {
        await withTelegramQueue(() => withUserbot(config, async client => {
            const channel = await ownedGroup(client, chatId)
            if (!channel || !await hasJoinBot(client, channel, config.userbotId)) return

            // Support may join after retries of the original update have stopped.
            // Only resume from their activity if a customer is already in the group.
            const isCustomer = (id: string) => id !== config.userbotId && !config.supportTeamIds.includes(id)
            if (!userIds.some(isCustomer)) {
                const members = await client.getParticipants(channel, { limit: 200, showTotal: false })
                const hasCustomer = members.some(user =>
                    user.className === "User" && !user.bot && !user.deleted && isCustomer(user.id.toString()),
                )
                if (!hasCustomer) return
            }

            await addSupport(client, channel, config.supportTeamIds)
            await verifyNextOwner(client, channel, config.supportTeamIds[0])
            // Removing the watcher marks completion even if the creator cannot leave.
            await removeJoinBot(chatId)
            await leaveGroup(client, channel)
        }))
    } finally {
        handlingJoins.delete(chatId)
    }
}
