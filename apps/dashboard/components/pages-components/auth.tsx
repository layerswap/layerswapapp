import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"
import { ThemeToggle } from "../theme-toggle"
import { SignInForm } from "../sign-in-form"
import { useAuthState } from "@/context/auth"
import { AuthDecoration } from "./auth-decoration"
import type { AuthSwap } from "@/lib/getAuthPageProps"
import { LayerswapMark } from "../icons/LayerswapLogo"
import Link from "next/link"
import { useRouter } from "next/router"
import { authReturnPath, chatPath, isChatReturn } from "@/lib/authReturnUrl"
import { ScheduleCallTrigger } from "../schedule-call-trigger"

const linkClassName = "font-medium text-foreground underline-offset-4 hover:underline cursor-pointer"

// Integrators reach the team from the sign-in page: "Chat with us" keeps them here, only switching the
// page to say sign-in continues to the chat (signing in creates the account if there is none).
function ContactOptions({ chat }: { chat: boolean }) {
    const bookDemo = (
        <ScheduleCallTrigger>
            {(open) => <button type="button" onClick={open} className={linkClassName}>Book a demo</button>}
        </ScheduleCallTrigger>
    )
    if (chat) return (
        <p className="mt-6 text-center text-sm text-muted-foreground">
            Prefer a call? {bookDemo}
        </p>
    )
    return (
        <p className="mt-6 text-center text-sm text-muted-foreground">
            Integrating Layerswap?{" "}
            <Link href={{ pathname: "/auth", query: { returnUrl: `${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}${chatPath}` } }} shallow scroll={false} className={linkClassName}>
                Chat with us
            </Link>
            <span aria-hidden="true"> · </span>
            {bookDemo}
        </p>
    )
}

type AuthPageProps = {
    swaps?: AuthSwap[]
}

const AuthPage = ({ swaps }: AuthPageProps) => {
    const { authData } = useAuthState()
    const router = useRouter()
    const chat = isChatReturn(router.query.returnUrl)
    const returnPage = new URL(authReturnPath(router.query.returnUrl), "https://dashboard.invalid")
    const claiming = returnPage.pathname === "/organizations" && !!returnPage.searchParams.get("claim_token")

    return (
        <div className="relative flex h-svh w-full flex-col overflow-hidden md:grid md:h-auto md:min-h-screen md:grid-cols-2 md:overflow-visible">
            <div className="flex h-[32svh] shrink-0 border-b border-border/60 bg-muted/40 md:h-auto md:border-b-0 md:border-r">
                <AuthDecoration swaps={swaps} />
            </div>

            <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-background md:min-h-screen md:overflow-visible">
                <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
                    <ThemeToggle />
                </div>

                <div className="flex flex-1 shrink-0 items-center justify-center px-4 py-8 sm:px-6 sm:py-12 md:px-10 md:py-20">
                    {authData === undefined ? (
                        <HugeiconsIcon
                            icon={Loading03Icon}
                            className="size-6 animate-spin text-muted-foreground"
                        />
                    ) : (
                        <div className="flex w-full max-w-[380px] flex-col items-center">
                            <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-gradient-to-b from-muted/80 to-muted/30 shadow-sm ring-1 ring-inset ring-background/60">
                                <LayerswapMark className="size-8 text-foreground" />
                            </div>
                            <h1 className="mt-5 text-center font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                                {claiming ? "Claim your account" : chat ? "Chat with the Layerswap team" : "Log into Layerswap"}
                            </h1>
                            {(claiming || chat) && (
                                <p className="mt-2 text-center text-sm text-muted-foreground">
                                    {claiming ? "Use the same email address you gave your agent."
                                        : <>Sign in or create an account, and we&apos;ll open a private Telegram
                                            group with our team right after.</>}
                                </p>
                            )}
                            <SignInForm />
                            <ContactOptions chat={chat} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default AuthPage
