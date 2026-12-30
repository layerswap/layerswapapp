// @vitest-environment node
import type { NextApiRequest, NextApiResponse } from "next"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import bigInt from "big-integer"
import { Api } from "telegram"
import { FloodWaitError } from "telegram/errors"
import { BinaryReader } from "telegram/extensions/BinaryReader"
import createChat from "@/pages/api/telegram/create-chat"
import webhook from "@/pages/api/telegram/webhook"

const userbot = vi.hoisted(() => ({
    connect: vi.fn(async () => true), destroy: vi.fn(async (): Promise<void> => {}),
    getEntity: vi.fn(), getMe: vi.fn(), invoke: vi.fn(),
    iterDialogs: vi.fn(), getInputEntity: vi.fn(), getParticipants: vi.fn(),
}))

// Keep the real GramJS request classes, replacing just the network client and session.
vi.mock("module", async importOriginal => {
    const original = await importOriginal<typeof import("module")>()
    const load = original.createRequire(import.meta.url)
    return {
        ...original,
        createRequire: () => (name: string) => {
            if (name === "telegram") return { Api: load(name).Api, TelegramClient: class { constructor() { return userbot } } }
            if (name === "telegram/sessions") return { StringSession: class {} }
            return load(name)
        },
    }
})

const chatId = -1000000000042
const channel = {
    className: "Channel", id: bigInt(42), accessHash: bigInt("-9007199254740993"),
    megagroup: true, creator: true,
}
const watcher = {
    className: "ChannelParticipantAdmin", userId: bigInt(300), promotedBy: bigInt(100), rank: "Support bot",
}
let admins: typeof watcher[]
const visitor = { id: 400, is_bot: false }
const secret = "test_secret"
const fetchMock = vi.fn()
let existingInvite: string | undefined
const lookupAdmins = vi.fn()
const leaveChat = vi.fn()
const supportRoles = new Map<string, "ChannelParticipant" | "ChannelParticipantAdmin">()
const inviteSupport = vi.fn()
const promoteSupport = vi.fn()
const nextOwner = vi.fn()
let canonicalInvite: string
let allowedUpdates: string[]
let webhookUrl: string
const saveInvite = vi.fn()

function response() {
    return {
        statusCode: 0, body: undefined as unknown, setHeader: vi.fn(),
        status(code: number) { this.statusCode = code; return this },
        json(body: unknown) { this.body = body },
        end() {},
    }
}

async function create(host = "app.test", forwardedHost?: string) {
    const res = response()
    await createChat({
        method: "POST",
        headers: { "sec-fetch-site": "same-origin", host, "x-forwarded-host": forwardedHost },
        cookies: { dashboardSession: "dss_" + "a".repeat(43) },
        body: { organization_id: 7, organization_name: "Untrusted" },
    } as unknown as NextApiRequest, res as unknown as NextApiResponse)
    return res
}

function join(user = visitor, oldStatus = "left", status = "member") {
    return {
        chat_member: {
            chat: { id: chatId, type: "supergroup" },
            from: { id: 100, is_bot: false },
            old_chat_member: { user, status: oldStatus },
            new_chat_member: { user, status },
        },
    }
}

function message(fields: Record<string, unknown>) {
    return { message: { chat: { id: chatId, type: "supergroup" }, from: visitor, ...fields } }
}

async function deliver(body: unknown, token: string | string[] = secret, method = "POST") {
    const res = response()
    await webhook({
        method, body, headers: { "x-telegram-bot-api-secret-token": token },
    } as unknown as NextApiRequest, res as unknown as NextApiResponse)
    return res.statusCode
}

function requests(name: string) {
    return userbot.invoke.mock.calls.map(([request]) => request).filter(request => request.className === name)
}

beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    vi.spyOn(console, "warn").mockImplementation(() => undefined)
    admins = [watcher]
    existingInvite = undefined
    lookupAdmins.mockImplementation(({ chat_id }) => Response.json({ ok: true, result: chat_id === chatId && admins.length ? [
        { status: "creator", user: { id: 100, is_bot: false } },
        { status: "administrator", user: { id: 300, is_bot: true }, custom_title: "Support bot" },
    ] : [] }))
    leaveChat.mockImplementation(() => {
        admins = []
        return Response.json({ ok: true, result: true })
    })
    canonicalInvite = "+group"
    supportRoles.clear()
    inviteSupport.mockImplementation((users: Api.InputPeerUser[]) => {
        for (const user of users) {
            supportRoles.set(user.userId.toString(), "ChannelParticipant")
        }
        return { missingInvitees: [] }
    })
    promoteSupport.mockImplementation((user: Api.InputPeerUser) => {
        supportRoles.set(user.userId.toString(), "ChannelParticipantAdmin")
        return {}
    })
    nextOwner.mockReturnValue(new Api.User({ id: bigInt(201) }))
    allowedUpdates = ["chat_member", "message"]
    webhookUrl = "https://app.test/dashboard/api/telegram/webhook"
    vi.stubEnv("TG_USERBOT_API_ID", "1")
    vi.stubEnv("TG_USERBOT_USER_ID", "100")
    vi.stubEnv("TG_USERBOT_API_HASH", "hash")
    vi.stubEnv("TG_USERBOT_SESSION", "session")
    vi.stubEnv("TG_SUPPORT_TEAM_USER_IDS", "201,202")
    vi.stubEnv("TG_JOIN_BOT_TOKEN", "bot-token")
    vi.stubEnv("TG_WEBHOOK_SECRET", secret)
    vi.stubEnv("NEXT_PUBLIC_DASHBOARD_API", "https://api.test")
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "/dashboard")
    vi.stubGlobal("fetch", fetchMock)
    saveInvite.mockImplementation(async () => {
        existingInvite ??= canonicalInvite
        return new Response(null, { status: 200 })
    })
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
        if (url.endsWith("/organizations/7")) return Response.json({ data: { id: 7, name: "Acme", telegram_group_invite_hash: existingInvite } })
        if (url.endsWith("/telegram_group")) return saveInvite(JSON.parse(String(init.body)).invite_hash)
        if (url.endsWith("/getMe")) return Response.json({ ok: true, result: { id: 300, username: "WatchBot", is_bot: true, can_join_groups: true } })
        if (url.endsWith("/getWebhookInfo")) return Response.json({ ok: true, result: {
            url: webhookUrl, allowed_updates: allowedUpdates,
        } })
        if (url.endsWith("/getChatAdministrators")) return lookupAdmins(JSON.parse(String(init.body)))
        if (url.endsWith("/leaveChat")) return leaveChat(JSON.parse(String(init.body)))
        throw new Error("Unexpected request")
    })
    userbot.iterDialogs.mockReturnValue([{ entity: channel, inputEntity: { className: "InputPeerChannel" } }])
    userbot.getParticipants.mockResolvedValue([
        new Api.User({ id: bigInt(100) }), new Api.User({ id: bigInt(300), bot: true }),
        new Api.User({ id: bigInt(201) }), new Api.User({ id: bigInt(202) }),
    ])
    userbot.getMe.mockResolvedValue({ id: bigInt(100) })
    userbot.getEntity.mockResolvedValue(new Api.User({ id: bigInt(300), bot: true, accessHash: bigInt(11) }))
    userbot.getInputEntity.mockImplementation(async userId => new Api.InputPeerUser({ userId, accessHash: bigInt(12) }))
    userbot.invoke.mockImplementation(async request => {
        switch (request.className) {
            case "channels.CreateChannel":
                return { chats: [channel] }
            case "channels.GetParticipants":
                return { participants: admins }
            case "messages.ExportChatInvite":
                return { link: "https://t.me/+group" }
            case "channels.GetParticipant": {
                const userId = request.participant.userId
                const className = supportRoles.get(userId.toString())
                if (!className) throw new Error("USER_NOT_PARTICIPANT")
                return { participant: { className, userId } }
            }
            case "channels.InviteToChannel":
                if (request.users[0].bot) return { missingInvitees: [] }
                return inviteSupport(request.users)
            case "channels.EditAdmin":
                if (request.userId.bot) return {}
                return promoteSupport(request.userId)
            case "InvokeWithoutUpdates":
                return nextOwner()
            default:
                return {}
        }
    })
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

it("uses the public tunnel host for webhook registration and saves the invite in development", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "")
    webhookUrl = "https://tunnel.test/api/telegram/webhook"

    expect((await create("localhost:3000")).statusCode).toBeGreaterThanOrEqual(500)
    expect(userbot.connect).not.toHaveBeenCalled()
    expect(await create("localhost:3000", "tunnel.test")).toMatchObject({
        statusCode: 200, body: { invite_hash: "+group" },
    })
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/organizations/7/telegram_group", expect.objectContaining({
        method: "PUT", body: JSON.stringify({ invite_hash: "+group" }),
    }))
    expect(requests("channels.InviteToChannel").map(r => r.users.map((u: Api.User) => u.id.toString()))).toEqual([["300"]])

    userbot.invoke.mockClear()
    expect(await deliver(join())).toBe(200)
    const invites = requests("channels.InviteToChannel")
    expect(invites).toHaveLength(1)
    expect(invites[0].users.map((user: Api.InputPeerUser) => user.userId.toString())).toEqual(["201", "202"])
})

it.each(["TG_JOIN_BOT_TOKEN", "TG_WEBHOOK_SECRET"])("requires %s in development before creating a group", async key => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv(key, undefined)
    expect((await create("localhost:3000", "app.test")).statusCode).toBeGreaterThanOrEqual(500)
    expect(userbot.connect).not.toHaveBeenCalled()
})

it("prepares just the watcher, then invites support on the first human join only", async () => {
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+group" } })
    expect(requests("channels.CreateChannel")[0]).toMatchObject({ megagroup: true, title: "Layerswap Team <> Acme" })
    expect(requests("channels.InviteToChannel").map(r => r.users.map((u: Api.User) => u.id.toString()))).toEqual([["300"]])
    expect(requests("channels.EditAdmin")[0].adminRights.other).toBe(true)
    expect(requests("channels.LeaveChannel")).toHaveLength(0)
    expect(userbot.iterDialogs).not.toHaveBeenCalled()
    expect(admins).toEqual([watcher])
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/organizations/7/telegram_group", expect.objectContaining({
        method: "PUT", body: JSON.stringify({ invite_hash: "+group" }),
    }))

    userbot.invoke.mockClear()
    expect(await deliver(join())).toBe(200)
    expect(await deliver(join())).toBe(200)
    expect(await deliver(join({ ...visitor, id: 401 }))).toBe(200)
    const invites = requests("channels.InviteToChannel")
    expect(invites).toHaveLength(1)
    expect(invites[0].channel.accessHash.toString()).toBe(channel.accessHash.toString())
    expect(invites[0].users.map((u: Api.InputPeerUser) => u.userId.toString())).toEqual(["201", "202"])
    expect(requests("channels.EditAdmin")[0].userId.userId.toString()).toBe("201")
    expect(requests("channels.LeaveChannel")).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledWith("https://api.telegram.org/botbot-token/leaveChat", expect.objectContaining({
        body: JSON.stringify({ chat_id: chatId }),
    }))
    expect(admins).toEqual([])
})

it("reuses existing invites even without the new bot settings", async () => {
    existingInvite = "+existing"
    vi.stubEnv("TG_JOIN_BOT_TOKEN", undefined)
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+existing" } })
    expect(userbot.connect).not.toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledTimes(1)
})

it("discards the unshared group when a different invite wins the write", async () => {
    canonicalInvite = "+winner"
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+winner" } })
    expect(requests("channels.DeleteChannel")).toHaveLength(1)
})

it("does not create a group without a registered membership webhook", async () => {
    allowedUpdates = ["message"]
    expect((await create()).statusCode).toBeGreaterThanOrEqual(500)
    expect(userbot.connect).not.toHaveBeenCalled()
})

it("keeps membership-only webhooks working while warning about missed-join recovery", async () => {
    allowedUpdates = ["chat_member"]
    expect((await create()).statusCode).toBe(200)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Re-register"))
})

it("does not publish an invite if the bot sends joins to another deployment", async () => {
    webhookUrl = "https://other.test/dashboard/api/telegram/webhook?private=hidden"
    const result = await create()
    expect(result).toMatchObject({
        statusCode: 503, body: { error: "Telegram support chat is unavailable on this dashboard address." },
    })
    expect(console.error).toHaveBeenCalledWith("[telegram] membership webhook mismatch", {
        expectedHost: "app.test", actualHost: "other.test",
    })
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("private=hidden")
    expect(userbot.connect).not.toHaveBeenCalled()
})

it("prevents simultaneous requests from creating multiple groups on one server", async () => {
    const results = await Promise.all([create(), create()])
    expect(results.map(result => result.statusCode).sort()).toEqual([200, 429])
    expect(requests("channels.CreateChannel")).toHaveLength(1)
})

it("ignores groups without the userbot as creator and its dedicated admin", async () => {
    userbot.iterDialogs.mockReturnValueOnce([{ entity: { ...channel, creator: false } }])
    expect(await deliver(join())).toBe(200)
    admins = [{ ...watcher, userId: bigInt(999) }]
    expect(await deliver(join())).toBe(200)
    admins = [{ ...watcher, promotedBy: bigInt(999) }]
    expect(await deliver(join())).toBe(200)
    admins = [{ ...watcher, rank: "Other" }]
    expect(await deliver(join())).toBe(200)
    expect(requests("channels.InviteToChannel")).toHaveLength(0)
    expect(requests("channels.LeaveChannel")).toHaveLength(0)
})

it("rejects unauthenticated or invalid webhook requests before reading state", async () => {
    expect(await deliver(join(), secret, "GET")).toBe(405)
    expect(await deliver(join(), "")).toBe(403)
    expect(await deliver(join(), "fake_secret")).toBe(403)
    expect(await deliver(join(), [secret])).toBe(403)
    vi.stubEnv("TG_WEBHOOK_SECRET", undefined)
    expect(await deliver(join())).toBe(503)
    expect(userbot.connect).not.toHaveBeenCalled()
})

it("ignores unrelated events, role changes, bots, support, the userbot and unknown groups", async () => {
    const restricted = join(visitor, "restricted")
    for (const body of [
        {}, { chat_join_request: {} }, { my_chat_member: join().chat_member },
        join(visitor, "member", "administrator"), join(visitor, "member", "left"),
        join(visitor, "left", "restricted"), join({ ...visitor, is_bot: true }),
        join({ ...visitor, id: 202 }), join({ ...visitor, id: 100 }),
        message({ from: { id: 201, is_bot: false }, text: "support" }),
        message({ from: { id: 100, is_bot: false }, text: "creator" }),
        message({ from: { id: 300, is_bot: true }, text: "watcher" }),
        message({ sender_chat: { id: chatId }, text: "anonymous" }),
        message({ chat: { id: 400, type: "private" }, text: "private" }),
        message({ left_chat_member: visitor }),
        message({ new_chat_members: [{ id: 202, is_bot: false }, { id: 300, is_bot: true }] }),
        { chat_member: { ...join().chat_member, chat: { type: "supergroup", id: chatId - 1 } } },
        { chat_member: { ...restricted.chat_member, old_chat_member: { ...restricted.chat_member.old_chat_member, is_member: true } } },
    ]) {
        expect(await deliver(body)).toBe(200)
    }
    expect(requests("channels.InviteToChannel")).toHaveLength(0)
    expect(admins).toEqual([watcher])
})

it.each([
    message({ from: { id: 100, is_bot: false }, new_chat_members: [{ id: 201, is_bot: false }, visitor] }),
    message({ text: "Can you help with an integration?" }),
    message({ caption: "Screenshot of the error" }),
])("recovers a missed join from a partner's group activity only once", async body => {
    expect(await deliver(body)).toBe(200)
    expect(await deliver(join())).toBe(200)
    expect(await deliver(message({ text: "Follow-up" }))).toBe(200)
    expect(inviteSupport).toHaveBeenCalledTimes(1)
    expect(promoteSupport).toHaveBeenCalledTimes(1)
    expect(leaveChat).toHaveBeenCalledTimes(1)
    expect(requests("channels.LeaveChannel")).toHaveLength(1)
})

it("retries a marked group while its owner, dialog or admin list is not yet visible", async () => {
    lookupAdmins.mockReturnValueOnce(Response.json({ ok: true, result: [
        { status: "administrator", user: { id: 300, is_bot: true }, custom_title: "Support bot" },
    ] }))
    expect(await deliver(join())).toBe(503)
    expect(userbot.connect).not.toHaveBeenCalled()
    userbot.iterDialogs.mockReturnValueOnce([]).mockReturnValueOnce([{ entity: { ...channel, accessHash: undefined } }])
    expect(await deliver(join())).toBe(503)
    expect(await deliver(join())).toBe(503)
    userbot.invoke.mockResolvedValueOnce({ participants: [] })
    expect(await deliver(join())).toBe(503)
    expect(inviteSupport).not.toHaveBeenCalled()
    expect(leaveChat).not.toHaveBeenCalled()
    expect(await deliver(join())).toBe(200)
    expect(inviteSupport).toHaveBeenCalledTimes(1)
})

it("waits for actual team membership even when Telegram accepts an invite", async () => {
    inviteSupport.mockImplementationOnce(() => {
        supportRoles.set("202", "ChannelParticipant")
        return { missingInvitees: [] }
    })
    expect(await deliver(join())).toBe(503)
    expect(promoteSupport).not.toHaveBeenCalled()
    expect(nextOwner).not.toHaveBeenCalled()
    expect(leaveChat).not.toHaveBeenCalled()
    expect(requests("channels.LeaveChannel")).toHaveLength(0)

    supportRoles.set("201", "ChannelParticipant")
    expect(await deliver(join())).toBe(200)
    expect(inviteSupport).toHaveBeenCalledTimes(1)
    expect(promoteSupport.mock.calls[0][0].userId.toString()).toBe("201")
    expect(leaveChat).toHaveBeenCalledTimes(1)
})

it("can finish on a late support join only when a partner is already in the group", async () => {
    vi.stubEnv("TG_SUPPORT_TEAM_USER_IDS", "201")
    const supportJoin = join({ id: 201, is_bot: false })
    supportRoles.set("201", "ChannelParticipant")
    userbot.getParticipants.mockResolvedValueOnce([
        new Api.User({ id: bigInt(100) }), new Api.User({ id: bigInt(300), bot: true }),
        new Api.User({ id: bigInt(201) }),
    ])
    expect(await deliver(supportJoin)).toBe(200)
    expect(promoteSupport).not.toHaveBeenCalled()
    expect(leaveChat).not.toHaveBeenCalled()

    userbot.getParticipants.mockResolvedValueOnce([new Api.User({ id: bigInt(visitor.id) })])
    expect(await deliver(supportJoin)).toBe(200)
    expect(inviteSupport).not.toHaveBeenCalled()
    expect(promoteSupport.mock.calls[0][0].userId.toString()).toBe("201")
    expect(leaveChat).toHaveBeenCalledTimes(1)
    expect(requests("channels.LeaveChannel")).toHaveLength(1)
})

it("keeps both accounts until the configured support admin is confirmed by ID", async () => {
    promoteSupport.mockReturnValueOnce({})
    expect(await deliver(join())).toBe(503)
    expect(nextOwner).not.toHaveBeenCalled()
    expect(leaveChat).not.toHaveBeenCalled()
    expect(requests("channels.LeaveChannel")).toHaveLength(0)

    userbot.invoke.mockResolvedValueOnce({ participants: admins }).mockResolvedValueOnce({
        participant: { className: "ChannelParticipantAdmin", userId: bigInt(visitor.id) },
    })
    expect(await deliver(join())).toBe(503)
    expect(leaveChat).not.toHaveBeenCalled()
    expect(requests("channels.LeaveChannel")).toHaveLength(0)

    supportRoles.set("201", "ChannelParticipantAdmin")
    expect(await deliver(join())).toBe(200)
    expect(inviteSupport).toHaveBeenCalledTimes(1)
    expect(promoteSupport).toHaveBeenCalledTimes(1)
    expect(leaveChat).toHaveBeenCalledTimes(1)
})

it.each([
    new Api.User({ id: bigInt(visitor.id) }),
    new Api.User({ id: bigInt(202) }),
    new Api.UserEmpty({ id: bigInt(201) }),
    new Api.User({ id: bigInt(201), bot: true }),
    undefined,
])("stays in the group if Telegram does not select the primary support admin as owner", async owner => {
    nextOwner.mockReturnValueOnce(owner)
    expect(await deliver(join())).toBe(503)
    expect(leaveChat).not.toHaveBeenCalled()
    expect(requests("channels.LeaveChannel")).toHaveLength(0)
    expect(await deliver(join())).toBe(200)
    expect(inviteSupport).toHaveBeenCalledTimes(1)
    expect(promoteSupport).toHaveBeenCalledTimes(1)
    expect(nextOwner).toHaveBeenCalledTimes(2)
    expect(leaveChat).toHaveBeenCalledTimes(1)
    expect(requests("channels.LeaveChannel")).toHaveLength(1)
})

it("serializes the future owner check with the group's peer and reads a GramJS User", async () => {
    expect(await deliver(join())).toBe(200)
    const [request] = requests("InvokeWithoutUpdates")
    const reader = new BinaryReader(request.getBytes())
    expect(reader.readInt(false)).toBe(Api.InvokeWithoutUpdates.CONSTRUCTOR_ID)
    expect(reader.readInt(false)).toBe(0x3b7d0ea6)
    const peer = reader.tgReadObject()
    expect(peer).toBeInstanceOf(Api.InputPeerChannel)
    expect(peer.channelId).toEqual(channel.id)
    expect(peer.accessHash).toEqual(channel.accessHash)
    const owner = request.readResult(new BinaryReader(new Api.User({ id: bigInt(201) }).getBytes()))
    expect(owner).toBeInstanceOf(Api.User)
    expect(owner.id.toString()).toBe("201")
    expect(nextOwner.mock.invocationCallOrder[0]).toBeLessThan(leaveChat.mock.invocationCallOrder[0])
})

it("retries partial invitations without re-adding team members or losing the pending group", async () => {
    inviteSupport.mockImplementationOnce(() => {
        supportRoles.set("201", "ChannelParticipant")
        return { missingInvitees: [{ userId: bigInt(202) }] }
    })
    expect(await deliver(join())).toBe(503)
    expect(admins).toEqual([watcher])
    expect(requests("channels.LeaveChannel")).toHaveLength(0)
    expect(requests("channels.EditAdmin")).toHaveLength(0)

    expect(await deliver(join())).toBe(200)
    const retry = requests("channels.InviteToChannel")[1]
    expect(retry.users.map((u: Api.InputPeerUser) => u.userId.toString())).toEqual(["202"])
    expect(admins).toEqual([])
})

it("retries overlapping deliveries without double-inviting support", async () => {
    const statuses = await Promise.all([deliver(join()), deliver(join())])
    expect(statuses.sort()).toEqual([200, 503])
    expect(await deliver(join())).toBe(200)
    expect(requests("channels.InviteToChannel")).toHaveLength(1)
})

it("finishes promotion after a timeout without sending another invite", async () => {
    supportRoles.set("201", "ChannelParticipant")
    supportRoles.set("202", "ChannelParticipant")
    promoteSupport.mockRejectedValueOnce(new Error("Timeout during promotion"))
    expect(await deliver(join())).toBe(503)
    expect(admins).toEqual([watcher])
    expect(requests("channels.LeaveChannel")).toHaveLength(0)

    supportRoles.set("201", "ChannelParticipantAdmin")
    expect(await deliver(join())).toBe(200)
    expect(requests("channels.InviteToChannel")).toHaveLength(0)
    expect(requests("channels.EditAdmin")).toHaveLength(1)
    expect(admins).toEqual([])
})

it("keeps the watcher through an owner lookup failure and stops inviting if the creator must stay", async () => {
    nextOwner.mockRejectedValueOnce(new Error("Owner lookup failed"))
    expect(await deliver(join())).toBe(503)
    expect(leaveChat).not.toHaveBeenCalled()
    expect(requests("channels.LeaveChannel")).toHaveLength(0)

    const invoke = userbot.invoke.getMockImplementation()!
    userbot.invoke.mockImplementation(async request => {
        if (request.className === "channels.LeaveChannel") throw new Error("USER_CREATOR")
        return invoke(request)
    })
    expect(await deliver(join())).toBe(200)
    expect(console.warn).toHaveBeenCalledWith("[telegram] userbot could not leave", "42")
    expect(await deliver(join())).toBe(200)
    expect(leaveChat).toHaveBeenCalledTimes(1)
    expect(inviteSupport).toHaveBeenCalledTimes(1)
    expect(promoteSupport).toHaveBeenCalledTimes(1)
})

it("finds an older support conversation on a later page and preserves the admin order", async () => {
    userbot.getInputEntity.mockRejectedValueOnce(new Error("Could not find the input entity for 201"))
    const firstSupport = new Api.InputPeerUser({ userId: bigInt(201), accessHash: bigInt(321) })
    const unrelated = { inputEntity: { className: "InputPeerChannel" } }
    userbot.iterDialogs.mockReturnValueOnce([{ entity: channel }]).mockReturnValueOnce([
        ...Array(100).fill(unrelated), { inputEntity: firstSupport },
    ])
    expect(await deliver(join())).toBe(200)
    expect(requests("channels.InviteToChannel")[0].users.map((u: Api.InputPeerUser) => u.userId.toString())).toEqual(["201", "202"])
    expect(requests("channels.EditAdmin")[0].userId).toBe(firstSupport)
})

it("destroys clients on a failed connection, after errors and on successful requests", async () => {
    userbot.connect.mockResolvedValueOnce(false)
    expect((await create()).statusCode).toBe(503)
    expect(userbot.invoke).not.toHaveBeenCalled()
    expect(userbot.destroy).toHaveBeenCalledTimes(1)
    userbot.getInputEntity.mockRejectedValueOnce(new Error("Could not find the input entity for 201"))
    expect(await deliver(join())).toBe(503)
    expect(userbot.destroy).toHaveBeenCalledTimes(2)
    expect(await deliver(join())).toBe(200)
    expect(userbot.destroy).toHaveBeenCalledTimes(3)
})

it("recognizes the real GramJS flood error even without the wire error name", async () => {
    userbot.invoke.mockRejectedValueOnce(new FloodWaitError({ capture: 3 }))
    expect(await create()).toMatchObject({ statusCode: 503, body: { error: "telegram rate-limited, try again shortly" } })
    expect(userbot.destroy).toHaveBeenCalledTimes(1)
})

it("serializes creation and joins in one process until the first client's cleanup finishes", async () => {
    let finish!: () => void
    const cleanup = new Promise<void>(resolve => { finish = resolve })
    userbot.destroy.mockReturnValueOnce(cleanup)
    const creating = create()
    await vi.waitFor(() => expect(userbot.destroy).toHaveBeenCalledTimes(1))
    const joining = deliver(join())
    await new Promise(resolve => setImmediate(resolve))
    expect(userbot.connect).toHaveBeenCalledTimes(1)
    finish()
    expect((await creating).statusCode).toBe(200)
    expect(await joining).toBe(200)
    expect(userbot.connect).toHaveBeenCalledTimes(2)
})

it.each(["+group", "+other"])("reconciles a lost write response against the canonical invite %s", async saved => {
    saveInvite.mockImplementationOnce(() => {
        existingInvite = saved
        throw new Error("timeout")
    })
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: saved } })
    expect(requests("channels.DeleteChannel")).toHaveLength(saved === "+group" ? 0 : 1)
})

it("re-reads the organization after an empty successful PUT response", async () => {
    saveInvite.mockImplementationOnce(() => {
        existingInvite = "+winner"
        return new Response(null, { status: 204 })
    })
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+winner" } })
    expect(requests("channels.DeleteChannel")).toHaveLength(1)
})

it("keeps an unconfirmed group after a timeout and repeated empty reads, then saves the same invite", async () => {
    saveInvite.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(new Response(null, { status: 502 }))
    expect((await create()).statusCode).toBe(503)
    expect((await create()).statusCode).toBe(503)
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+group" } })
    expect(saveInvite.mock.calls).toEqual([["+group"], ["+group"], ["+group"]])
    expect(requests("channels.CreateChannel")).toHaveLength(1)
    expect(requests("channels.DeleteChannel")).toHaveLength(0)
})

it("uses only the existing organization API in production and needs no DashboardAPI calls on join", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const organization = "https://api.test/api/organizations/7"
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+group" } })
    const calls = fetchMock.mock.calls.filter(([url]) => url.startsWith("https://api.test/"))
    expect(calls.map(([url]) => url)).toEqual([organization, organization, organization + "/telegram_group", organization])
    expect(calls[2][1].headers).toEqual({
        Authorization: "Bearer dss_" + "a".repeat(43),
        "Content-Type": "application/json",
    })
    fetchMock.mockClear()
    expect(await deliver(join())).toBe(200)
    expect(fetchMock.mock.calls.every(([url]) => url.startsWith("https://api.telegram.org/"))).toBe(true)
    expect(requests("channels.InviteToChannel")).toHaveLength(2)
})

it("allows Telegram to retry a failed connection after destroying the client", async () => {
    userbot.connect.mockRejectedValueOnce(new Error("disconnected"))
    expect(await deliver(join())).toBe(503)
    expect(await deliver(join())).toBe(200)
    expect(userbot.destroy.mock.invocationCallOrder[0]).toBeLessThan(userbot.connect.mock.invocationCallOrder[1])
    expect(requests("channels.InviteToChannel")).toHaveLength(1)
})

it.each(["+group", "+elsewhere"])("reconciles a delayed commit to %s before returning a saved invite", async saved => {
    saveInvite.mockRejectedValueOnce(new Error("timeout"))
    expect((await create()).statusCode).toBe(503)
    existingInvite = saved
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: saved } })
    expect(requests("channels.DeleteChannel")).toHaveLength(saved === "+group" ? 0 : 1)
    expect(requests("channels.CreateChannel")).toHaveLength(1)
    expect(saveInvite).toHaveBeenCalledTimes(1)
})

it.each(["creation", "cleanup"])("blocks immediate retries after losing the %s response", async step => {
    const clock = vi.spyOn(Date, "now")
    const now = Date.now()
    try {
        if (step === "creation") {
            userbot.invoke.mockRejectedValueOnce(new Error("Reply lost"))
        } else {
            userbot.invoke.mockResolvedValueOnce({ chats: [channel] })
                .mockRejectedValueOnce(new Error("setup failed"))
                .mockRejectedValueOnce(new Error("cleanup failed"))
        }
        expect((await create()).statusCode).toBeGreaterThanOrEqual(500)
        expect((await create()).statusCode).toBe(503)
        expect(requests("channels.CreateChannel")).toHaveLength(1)
        expect(requests("channels.DeleteChannel")).toHaveLength(step === "cleanup" ? 1 : 0)
        clock.mockReturnValue(now + 11 * 60_000)
        expect((await create()).statusCode).toBe(200)
    } finally {
        clock.mockRestore()
    }
})

it("allows a retry after confirmed cleanup", async () => {
    userbot.invoke.mockResolvedValueOnce({ chats: [channel] })
        .mockRejectedValueOnce(new Error("setup failed"))
        .mockResolvedValueOnce({})
    expect((await create()).statusCode).toBeGreaterThanOrEqual(500)
    expect(requests("channels.DeleteChannel")).toHaveLength(1)
    expect((await create()).statusCode).toBe(200)
})

it.each(["new", "recovered"])("keeps the %s candidate for cleanup when deletion fails", async kind => {
    if (kind === "recovered") {
        saveInvite.mockRejectedValueOnce(new Error("timeout"))
        expect((await create()).statusCode).toBe(503)
    }
    canonicalInvite = "+winner"
    const invoke = userbot.invoke.getMockImplementation()!
    userbot.invoke.mockImplementation(async req => {
        if (req.className === "channels.DeleteChannel") throw new Error("unavailable")
        return invoke(req)
    })
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+winner" } })
    expect(requests("channels.DeleteChannel")).toHaveLength(1)
    userbot.invoke.mockImplementation(invoke)
    expect((await create()).statusCode).toBe(200)
    expect((await create()).statusCode).toBe(200)
    expect(requests("channels.DeleteChannel")).toHaveLength(2)
    expect(requests("channels.CreateChannel")).toHaveLength(1)
})

it("keeps a duplicate pending if it cannot verify the group's ownership", async () => {
    saveInvite.mockRejectedValueOnce(new Error("timeout"))
    expect((await create()).statusCode).toBe(503)
    existingInvite = "+winner"
    userbot.iterDialogs.mockReturnValueOnce([])
    expect(await create()).toMatchObject({ statusCode: 200, body: { invite_hash: "+winner" } })
    expect(requests("channels.DeleteChannel")).toHaveLength(0)
    expect((await create()).statusCode).toBe(200)
    expect(requests("channels.DeleteChannel")).toHaveLength(1)
})

it("allows another attempt after Telegram rejects creation with a flood wait", async () => {
    userbot.invoke.mockRejectedValueOnce(new FloodWaitError({ capture: 3 }))
    expect((await create()).statusCode).toBe(503)
    expect((await create()).statusCode).toBe(200)
})

it("checks the owner before connecting and still verifies the watcher's promotion", async () => {
    admins = [{ ...watcher, promotedBy: bigInt(999) }]
    expect(await deliver(join())).toBe(200)
    expect(lookupAdmins).toHaveBeenCalledWith({ chat_id: chatId })
    expect(lookupAdmins.mock.invocationCallOrder[0]).toBeLessThan(userbot.connect.mock.invocationCallOrder[0])
    expect(userbot.getMe).toHaveBeenCalledTimes(1)
    expect(requests("channels.GetParticipants")).toHaveLength(1)
    expect(requests("channels.InviteToChannel")).toHaveLength(0)
    expect(leaveChat).not.toHaveBeenCalled()
})

it.each([true, false])("acknowledges a foreign group without connecting when leaveChat succeeds=%s", async success => {
    lookupAdmins.mockReturnValueOnce(Response.json({ ok: true, result: [
        { status: "creator", user: { id: 999, is_bot: false } },
        { status: "administrator", user: { id: 300, is_bot: true } },
    ] }))
    if (!success) leaveChat.mockRejectedValueOnce(new Error("unavailable"))
    expect(await deliver(join())).toBe(200)
    expect(leaveChat).toHaveBeenCalledWith({ chat_id: chatId })
    if (!success) expect(console.warn).toHaveBeenCalledWith("[telegram] could not leave foreign group", chatId)
    expect(userbot.connect).not.toHaveBeenCalled()
    expect(userbot.iterDialogs).not.toHaveBeenCalled()
})

it("ignores a group with no creator without leaving it or connecting", async () => {
    lookupAdmins.mockReturnValueOnce(Response.json({ ok: true, result: [
        { status: "administrator", user: { id: 300, is_bot: true } },
    ] }))
    expect(await deliver(join())).toBe(200)
    expect(leaveChat).not.toHaveBeenCalled()
    expect(userbot.connect).not.toHaveBeenCalled()
})

it.each([429, 500, "network"])("retries a failed administrator lookup (%s) without connecting", async status => {
    if (typeof status === "number") {
        lookupAdmins.mockReturnValueOnce(Response.json({ ok: false }, { status }))
    } else {
        lookupAdmins.mockRejectedValueOnce(new Error("offline"))
    }
    expect(await deliver(join())).toBe(503)
    expect(leaveChat).not.toHaveBeenCalled()
    expect(userbot.connect).not.toHaveBeenCalled()
})

it("acknowledges a queued update after the watcher has left", async () => {
    lookupAdmins.mockReturnValueOnce(Response.json({ ok: false, description: "Forbidden: bot is not a member" }, { status: 403 }))
    expect(await deliver(join())).toBe(200)
    expect(leaveChat).not.toHaveBeenCalled()
})

it("refuses both creation and a matching owner lookup when the GramJS account changed", async () => {
    userbot.getMe.mockResolvedValue({ id: bigInt(999) })
    expect((await create()).statusCode).toBe(503)
    expect(await deliver(join())).toBe(503)
    expect(userbot.destroy).toHaveBeenCalledTimes(2)
    expect(userbot.iterDialogs).not.toHaveBeenCalled()
    expect(userbot.invoke).not.toHaveBeenCalled()
    expect(leaveChat).not.toHaveBeenCalled()
    expect(saveInvite).not.toHaveBeenCalled()
})

it("keeps the marked watcher when an ID typo makes a real group appear foreign", async () => {
    vi.stubEnv("TG_USERBOT_USER_ID", "999")
    expect(await deliver(join())).toBe(200)
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("TG_USERBOT_USER_ID"), chatId)
    expect(leaveChat).not.toHaveBeenCalled()
    expect(userbot.connect).not.toHaveBeenCalled()
})

it.each([undefined, "0", "1e2", "9007199254740992"])("rejects an invalid userbot ID (%s) before Telegram actions", async id => {
    vi.stubEnv("TG_USERBOT_USER_ID", id)
    expect((await create()).statusCode).toBe(503)
    expect(await deliver(join())).toBe(503)
    expect(lookupAdmins).not.toHaveBeenCalled()
    expect(userbot.connect).not.toHaveBeenCalled()
    expect(leaveChat).not.toHaveBeenCalled()
})

it("checks the webhook again before publishing a pending invite", async () => {
    saveInvite.mockRejectedValueOnce(new Error("timeout"))
    expect((await create()).statusCode).toBe(503)
    const registered = webhookUrl
    webhookUrl = "https://other.test/dashboard/api/telegram/webhook"
    expect((await create()).statusCode).toBe(503)
    expect(saveInvite).toHaveBeenCalledTimes(1)
    webhookUrl = registered
    expect((await create()).statusCode).toBe(200)
    expect(saveInvite.mock.calls).toEqual([["+group"], ["+group"]])
    expect(userbot.connect).toHaveBeenCalledTimes(1)
})
