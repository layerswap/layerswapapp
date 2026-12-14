import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"
import { useAuthState } from "@/context/auth"
import { findDefaultOrganization } from "@/lib/defaultOrganization"
import { apiClient, Organization } from "@/lib/layerSwapApiClient"
import { requestSupportChat, supportChatFallbackError, telegramInviteUrl } from "@/lib/supportChat"
import { Button, buttonVariants } from "../ui/button"
import { ThemeToggle } from "../theme-toggle"
import { LayerswapMark } from "../icons/LayerswapLogo"
import { ScheduleCallTrigger } from "../schedule-call-trigger"
import { OrganizationNameStep } from "../organization-name-step"
import { cn } from "@/lib/utils"

type ChatState =
    | { step: "working" }
    // A new user has no organization yet. They may name it (the chat is named after it) or skip.
    | { step: "name"; organization?: undefined }
    | { step: "ready"; inviteUrl: string; organization: Organization; opened?: boolean }
    | { step: "error"; message: string; organization?: Organization }

// A 429 means this organization's chat is being created right now, by another tab or a teammate.
// The group is written to the organization once, so a fresh read usually already has it.
async function storedInviteHash(organizationId: number): Promise<string | undefined> {
    const organizations = (await apiClient.GetOrganizationsAsync()).data || []
    return organizations.find(o => o.id === organizationId)?.telegram_group_invite_hash || undefined
}

// Telegram opens in a new tab so the dashboard stays open. This runs without a click (straight after
// sign-in), so the browser may block it; the page then offers a button, which a browser always allows.
// No "noopener" here: with it, window.open returns null even when the tab opened, hiding whether it was blocked.
function openInNewTab(url: string): boolean {
    const tab = window.open(url, "_blank")
    if (!tab) return false
    tab.opener = null
    return true
}

async function openOrganizationChat(organization: Organization): Promise<ChatState> {
    if (organization.telegram_group_invite_hash) {
        return { step: "ready", inviteUrl: telegramInviteUrl(organization.telegram_group_invite_hash), organization }
    }

    const result = await requestSupportChat(organization)
    if (result.ok) return { step: "ready", inviteUrl: telegramInviteUrl(result.inviteHash), organization }
    if (result.status === 429) {
        const inviteHash = await storedInviteHash(organization.id).catch(() => undefined)
        if (inviteHash) return { step: "ready", inviteUrl: telegramInviteUrl(inviteHash), organization }
        return {
            step: "error",
            message: "Your chat is being set up. Check Telegram, or try again in a few minutes.",
            organization,
        }
    }
    return { step: "error", message: result.error ?? supportChatFallbackError, organization }
}

const ChatPage = () => {
    const { authData, email } = useAuthState()
    const [state, setState] = useState<ChatState>({ step: "working" })
    // The session refresh can update auth state again; run once so a new user gets one organization and one chat.
    const started = useRef(false)

    const openChat = useCallback(async (organization: Organization) => {
        setState({ step: "working" })
        let next: ChatState
        try {
            next = await openOrganizationChat(organization)
        } catch {
            next = { step: "error", message: supportChatFallbackError, organization }
        }
        if (next.step === "ready") next = { ...next, opened: openInNewTab(next.inviteUrl) }
        setState(next)
    }, [])

    const run = useCallback(async () => {
        setState({ step: "working" })
        let organization: Organization | undefined
        try {
            organization = await findDefaultOrganization()
        } catch {
            setState({ step: "error", message: supportChatFallbackError })
            return
        }
        if (organization) await openChat(organization)
        else setState({ step: "name" })
    }, [openChat])

    useEffect(() => {
        // Wait for the session check; the email may stay unknown if that check fails.
        if (authData === undefined || started.current) return
        started.current = true
        void run()
    }, [authData, run])

    const organization = state.step === "working" ? undefined : state.organization

    return (
        <div className="relative flex min-h-svh w-full flex-col bg-background">
            <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
                <ThemeToggle />
            </div>
            <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
                <div className="flex w-full max-w-[400px] flex-col items-center text-center">
                    <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-gradient-to-b from-muted/80 to-muted/30 shadow-sm ring-1 ring-inset ring-background/60">
                        <LayerswapMark className="size-8 text-foreground" />
                    </div>

                    {state.step === "working" && (
                        <div role="status" className="flex flex-col items-center">
                            <h1 className="mt-5 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                                Setting up your chat
                            </h1>
                            <p className="mt-2 text-sm text-muted-foreground">
                                We&apos;re creating a private Telegram group for you and the Layerswap team.
                                This can take a few seconds.
                            </p>
                            <HugeiconsIcon icon={Loading03Icon} className="mt-6 size-6 animate-spin text-muted-foreground" />
                        </div>
                    )}

                    {state.step === "name" && <OrganizationNameStep email={email} onCreated={openChat} />}

                    {state.step === "ready" && (
                        <div role="status" className="flex w-full flex-col items-center">
                            <h1 className="mt-5 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                                Your chat is ready
                            </h1>
                            <p className="mt-2 text-sm text-muted-foreground">
                                {state.opened
                                    ? "We opened your private group with the Layerswap team in a new tab. If you don't see it, use the button below."
                                    : "Your private group with the Layerswap team is ready. Open it in Telegram to start the conversation."}
                                {" If support isn't in the group yet, we'll invite them when you join."}
                            </p>
                            <a
                                href={state.inviteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={cn(buttonVariants({ size: "lg" }), "mt-6 w-full")}
                            >
                                Open Telegram
                            </a>
                        </div>
                    )}

                    {state.step === "error" && (
                        <div role="alert" className="flex w-full flex-col items-center">
                            <h1 className="mt-5 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                                We couldn&apos;t open your chat
                            </h1>
                            <p className="mt-2 text-sm text-muted-foreground">{state.message}</p>
                            <Button size="lg" className="mt-6 w-full" onClick={() => void run()}>
                                Try again
                            </Button>
                            <ScheduleCallTrigger>
                                {(open) => (
                                    <Button variant="secondary" size="lg" className="mt-2 w-full" onClick={open}>
                                        Book a demo instead
                                    </Button>
                                )}
                            </ScheduleCallTrigger>
                        </div>
                    )}

                    {organization && (
                        <Link
                            href={`/organizations/${encodeURIComponent(organization.name)}`}
                            className="mt-6 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                            Continue to dashboard
                        </Link>
                    )}
                </div>
            </main>
        </div>
    )
}

export default ChatPage
