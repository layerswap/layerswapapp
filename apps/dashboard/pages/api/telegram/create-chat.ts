import type { NextApiRequest, NextApiResponse } from "next"
import { createRequire } from "module"
import type { TelegramClient as TelegramClientType, Api as ApiType } from "telegram"
import type { StringSession as StringSessionType } from "telegram/sessions"
import type bigIntType from "big-integer"
import { dashboardApi, sameOrigin, sessionToken } from "@/lib/server/dashboardSession"
import { rateLimitHit } from "@/lib/server/rateLimit"

// Force Node's CommonJS resolver so GramJS's internal instanceof checks see a single
// module identity (bundlers create two copies, which breaks `session instanceof Session`).
const nodeRequire = createRequire(import.meta.url)
const { TelegramClient, Api } = nodeRequire("telegram") as {
    TelegramClient: typeof TelegramClientType
    Api: typeof ApiType
}
const { StringSession } = nodeRequire("telegram/sessions") as {
    StringSession: typeof StringSessionType
}
const bigInt = nodeRequire("big-integer") as typeof bigIntType

export const config = {
    maxDuration: 30,
}

type CreateChatResponse = { invite_hash: string } | { error: string }

// Telegram invite links look like `https://t.me/+abcDef123` — we persist only the
// hash portion (`+abcDef123`) and prepend the host at render time.
const TELEGRAM_INVITE_HASH = /^https:\/\/t\.me\/(\+[a-zA-Z0-9_-]+)$/

const RATE_LIMIT_WINDOW_SECONDS = 600

class HttpError extends Error {
    constructor(public readonly status: number, message: string) {
        super(message)
    }
}

type AuthContext = { token: string }

function authenticate(req: NextApiRequest): AuthContext {
    if (!sameOrigin(req)) throw new HttpError(403, "invalid origin")
    const token = sessionToken(req.cookies)
    if (!token) throw new HttpError(401, "missing session")
    return { token }
}

type OrgContext = { organizationId: number; organizationName: string }

function parseOrgBody(req: NextApiRequest): OrgContext {
    const body = (req.body ?? {}) as { organization_id?: unknown; organization_name?: unknown }
    const organizationId = Number(body.organization_id)
    const organizationName = typeof body.organization_name === "string" ? body.organization_name.trim() : ""
    if (!Number.isInteger(organizationId) || organizationId <= 0 || !organizationName) {
        throw new HttpError(400, "organization_id and organization_name are required")
    }
    return { organizationId, organizationName }
}

type TelegramEnv = {
    apiId: number
    apiHash: string
    session: string
    supportTeamIds: bigIntType.BigInteger[]
}

function loadTelegramEnv(): TelegramEnv {
    const apiId = Number(process.env.TG_USERBOT_API_ID)
    const apiHash = process.env.TG_USERBOT_API_HASH
    const session = process.env.TG_USERBOT_SESSION
    const teamIdsRaw = process.env.TG_SUPPORT_TEAM_USER_IDS
    if (!apiId || !apiHash || !session || !teamIdsRaw) {
        throw new HttpError(500, "telegram backend not configured")
    }
    const supportTeamIds = teamIdsRaw
        .split(",")
        .map(s => s.trim())
        .filter(Boolean)
        .map(s => bigInt(s))
    return { apiId, apiHash, session, supportTeamIds }
}

function createClient(env: TelegramEnv): TelegramClientType {
    return new TelegramClient(new StringSession(env.session), env.apiId, env.apiHash, {
        connectionRetries: 2,
    })
}

async function resolveSupportUsers(
    client: TelegramClientType,
    supportTeamIds: bigIntType.BigInteger[],
): Promise<ApiType.TypeInputUser[]> {
    // Pull recent dialogs so the userbot's entity cache has access_hash for the
    // team users. Without this, CreateChat fails with
    // "Could not find the input entity for ...".
    await client.getDialogs({ limit: 100 })
    const entities = await Promise.all(supportTeamIds.map(id => client.getInputEntity(id)))
    return entities as unknown as ApiType.TypeInputUser[]
}

async function createBasicChat(
    client: TelegramClientType,
    title: string,
    users: ApiType.TypeInputUser[],
): Promise<bigIntType.BigInteger> {
    const created = (await client.invoke(
        new Api.messages.CreateChat({ title, users }),
    )) as {
        updates?: { chats?: Array<{ id: bigIntType.BigInteger }> }
        chats?: Array<{ id: bigIntType.BigInteger }>
    }
    const chats = created.updates?.chats ?? created.chats ?? []
    const chatId = chats[0]?.id
    if (!chatId) throw new Error("CreateChat returned no chat")
    return chatId
}

type SupergroupRefs = {
    inputPeerChannel: ApiType.InputPeerChannel
    inputChannel: ApiType.InputChannel
}

async function migrateToSupergroup(
    client: TelegramClientType,
    chatId: bigIntType.BigInteger,
): Promise<SupergroupRefs> {
    // Basic-chat invite links are owned by the issuer and Telegram revokes them
    // when the issuer leaves; supergroup invites are chat-owned and survive the
    // userbot's exit.
    const migrated = (await client.invoke(new Api.messages.MigrateChat({ chatId }))) as {
        chats?: Array<{
            className?: string
            id: bigIntType.BigInteger
            accessHash?: bigIntType.BigInteger
        }>
    }
    const channel = migrated.chats?.find(c => c.className === "Channel" && c.accessHash)
    if (!channel?.accessHash) throw new Error("MigrateChat did not return a channel")
    return {
        inputPeerChannel: new Api.InputPeerChannel({
            channelId: channel.id,
            accessHash: channel.accessHash,
        }),
        inputChannel: new Api.InputChannel({
            channelId: channel.id,
            accessHash: channel.accessHash,
        }),
    }
}

async function promoteSupportAdmin(
    client: TelegramClientType,
    inputChannel: ApiType.InputChannel,
    user: ApiType.TypeInputUser,
    organizationId: number,
): Promise<void> {
    // Promote so the supergroup retains an admin once the userbot leaves.
    await client
        .invoke(
            new Api.channels.EditAdmin({
                channel: inputChannel,
                userId: user,
                adminRights: new Api.ChatAdminRights({
                    changeInfo: true,
                    deleteMessages: true,
                    banUsers: true,
                    inviteUsers: true,
                    pinMessages: true,
                    manageCall: true,
                }),
                rank: "Support",
            }),
        )
        .catch(err => {
            console.warn("[telegram create-chat] admin promotion failed", {
                organizationId,
                error: err instanceof Error ? err.message : String(err),
            })
        })
}

async function exportInviteHash(
    client: TelegramClientType,
    inputPeerChannel: ApiType.InputPeerChannel,
): Promise<string> {
    // Permanent, multi-use invite — one group lives on the org record and is
    // reused across every member, so the link must not be single-use or time-bound.
    const invite = (await client.invoke(
        new Api.messages.ExportChatInvite({ peer: inputPeerChannel }),
    )) as { link: string }
    const match = invite.link.match(TELEGRAM_INVITE_HASH)
    if (!match) {
        console.error("[telegram create-chat] unexpected invite URL shape", { link: invite.link })
        throw new HttpError(500, "failed to create chat")
    }
    return match[1]
}

async function persistInviteHash(
    dashboardApiBase: string,
    token: string,
    organizationId: number,
    inviteHash: string,
): Promise<string> {
    // Write-once: if a concurrent caller already stored a hash, the backend
    // returns the existing one and we treat our freshly-created chat as an
    // orphan (manual cleanup via the userbot).
    const putRes = await fetch(
        `${dashboardApiBase}/api/organizations/${organizationId}/telegram_group`,
        {
            method: "PUT",
            redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000),
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ invite_hash: inviteHash }),
        },
    )
    const putJson = (await putRes.json().catch(() => ({}))) as {
        data?: { telegram_group_invite_hash?: string }
    }
    if (!putRes.ok) {
        console.error("[telegram create-chat] backend persist failed", {
            organizationId,
            status: putRes.status,
        })
        throw new HttpError(502, "failed to persist chat link")
    }
    const savedHash = putJson?.data?.telegram_group_invite_hash
    if (typeof savedHash !== "string" || !savedHash.trim()) {
        throw new HttpError(502, "failed to persist chat link")
    }
    return savedHash
}

async function leaveChannel(
    client: TelegramClientType,
    inputChannel: ApiType.InputChannel,
    organizationId: number,
): Promise<void> {
    // Userbot exits so support sees a clean chat once the customer joins.
    await client
        .invoke(new Api.channels.LeaveChannel({ channel: inputChannel }))
        .catch(err => {
            console.warn("[telegram create-chat] failed to leave chat", {
                organizationId,
                error: err instanceof Error ? err.message : String(err),
            })
        })
}

function mapError(err: unknown): HttpError {
    if (err instanceof HttpError) return err
    const message = err instanceof Error ? err.message : String(err)
    if (/AUTH_KEY_UNREGISTERED|SESSION_REVOKED|SESSION_EXPIRED/i.test(message)) {
        return new HttpError(503, "telegram session unavailable")
    }
    if (/FLOOD_WAIT/i.test(message)) {
        return new HttpError(503, "telegram rate-limited, try again shortly")
    }
    console.error("[telegram create-chat]", message)
    return new HttpError(500, "failed to create chat")
}

async function disconnectQuietly(client: TelegramClientType): Promise<void> {
    try {
        await client.disconnect()
    } catch {}
}

async function runTelegramFlow(
    env: TelegramEnv,
    auth: AuthContext,
    org: OrgContext,
    dashboardApiBase: string,
): Promise<string> {
    const client = createClient(env)
    try {
        await client.connect()
        const supportUsers = await resolveSupportUsers(client, env.supportTeamIds)
        const chatId = await createBasicChat(
            client,
            `Layerswap Team <> ${org.organizationName}`,
            supportUsers,
        )
        const { inputPeerChannel, inputChannel } = await migrateToSupergroup(client, chatId)
        await promoteSupportAdmin(client, inputChannel, supportUsers[0], org.organizationId)
        const inviteHash = await exportInviteHash(client, inputPeerChannel)
        const canonicalHash = await persistInviteHash(
            dashboardApiBase,
            auth.token,
            org.organizationId,
            inviteHash,
        )
        await leaveChannel(client, inputChannel, org.organizationId)
        return canonicalHash
    } finally {
        await disconnectQuietly(client)
    }
}

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<CreateChatResponse>,
) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST")
        return res.status(405).json({ error: "method not allowed" })
    }

    try {
        const auth = authenticate(req)
        const org = parseOrgBody(req)
        const dashboardApiBase = dashboardApi()

        // Verify the session and membership before any Telegram action or rate-limit mutation.
        const membership = await fetch(`${dashboardApiBase}/api/organizations/${org.organizationId}`, {
            headers: { Authorization: `Bearer ${auth.token}` },
            redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
        })
        if (membership.status === 401) throw new HttpError(401, "sign in required")
        if (membership.status === 403 || membership.status === 404) throw new HttpError(403, "organization access required")
        if (!membership.ok) throw new HttpError(503, "dashboard unavailable")
        const organization = (await membership.json()).data
        if (organization?.id !== org.organizationId || typeof organization.name !== "string")
            throw new HttpError(403, "organization access required")
        org.organizationName = organization.name
        const existingHash = organization.telegram_group_invite_hash
        if (typeof existingHash === "string" && existingHash.trim()) {
            return res.status(200).json({ invite_hash: existingHash })
        }

        const env = loadTelegramEnv()
        if (await rateLimitHit(`tg:create:org:${org.organizationId}`, RATE_LIMIT_WINDOW_SECONDS)) {
            throw new HttpError(429, "you already have a chat open — check Telegram")
        }

        const canonicalHash = await runTelegramFlow(env, auth, org, dashboardApiBase)
        return res.status(200).json({ invite_hash: canonicalHash })
    } catch (err) {
        const httpErr = mapError(err)
        return res.status(httpErr.status).json({ error: httpErr.message })
    }
}
