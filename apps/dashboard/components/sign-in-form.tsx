import { useEffect, useState } from "react"
import { useRouter } from "next/router"
import { Icons } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { UserEmailForm } from "@/components/user-email-form"
import { useTimerState } from "@/context/timer"
import { cooldownSeconds } from "@/lib/codeCooldown"
import { telemetry } from "@/lib/telemetry"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"

type Provider = "google" | "github"
type Session = { providers: Provider[]; pending: { provider: Provider; email: string } | null }
const basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""
const endpoint = `${basePath}/api/auth/social`
const providerNames: Record<Provider, string> = { google: "Google", github: "GitHub" }
// Shown while DashboardAPI is asked which providers are configured, so the form doesn't jump when they arrive.
const expectedProviders: Provider[] = ["google", "github"]

const divider = <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>

function ProviderIcon({ provider }: { provider: Provider }) {
    return provider === "google"
        ? <Icons.google className="size-4" aria-hidden="true" />
        : <Icons.gitHub className="size-4" aria-hidden="true" />
}

export function SignInForm() {
    const router = useRouter()
    const [session, setSession] = useState<Session>()
    const [discoveryFailed, setDiscoveryFailed] = useState(false)
    const [email, setEmail] = useState("")
    const [code, setCode] = useState("")
    const [sent, setSent] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const { startUntil, started, secondsRemaining } = useTimerState()
    useEffect(() => {
        const controller = new AbortController()
        fetch(`${endpoint}/session`, { cache: "no-store", signal: controller.signal })
            .then(async response => { if (!response.ok) throw new Error(); return response.json() as Promise<Session> })
            .then(value => { setSession(value); setEmail(value.pending?.email || "") })
            // Email sign-in remains available when discovery fails.
            .catch(() => { if (!controller.signal.aborted) setDiscoveryFailed(true) })
        return () => controller.abort()
    }, [])

    async function request(action: "code" | "complete" | "cancel") {
        setBusy(true); setError("")
        const finish = telemetry.startOperation({ code: "sign_in_code", complete: "sign_in", cancel: "sign_in_cancel" }[action], { method: session?.pending?.provider })
        try {
            const response = await fetch(`${endpoint}/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code }) })
            const data = await response.json().catch(() => ({}))
            finish(response.ok ? "succeeded" : "failed", { http_status: response.status, reason_code: response.ok ? undefined : "http_error" })
            if (action === "code" && (response.ok || response.status === 429)) {
                setSent(true)
                startUntil(Date.now() + cooldownSeconds(data?.retry_after_seconds) * 1000)
                return
            }
            if (!response.ok) {
                // The pending sign-in is gone, so go back to the provider buttons instead of asking for another code.
                if (data.restart) { setSession(previous => previous ? { ...previous, pending: null } : previous); setSent(false); setCode("") }
                throw new Error(data.error || "Sign-in failed. Please try again.")
            }
            if (action === "complete") window.location.assign(data.return_url)
            if (action === "cancel") { setSession(previous => previous ? { ...previous, pending: null } : previous) }
        } catch (failure) {
            // Ignored when the response above was already reported.
            finish("failed", { reason_code: "network_error" })
            setError(failure instanceof Error ? failure.message : "Sign-in failed. Please try again.")
        } finally { setBusy(false) }
    }

    if (session?.pending) return (
        <form className="mt-6 flex w-full flex-col gap-4" onSubmit={event => { event.preventDefault(); void request(sent ? "complete" : "code") }}>
            <p className="text-center text-sm text-muted-foreground">Verify your email to finish signing in with {providerNames[session.pending.provider]}.</p>
            <Label htmlFor="social-email">Email</Label>
            <Input id="social-email" type="email" value={email} onChange={event => setEmail(event.target.value)} readOnly={!!session.pending.email || sent} disabled={busy} required autoComplete="email" />
            {sent && <>
                <p className="text-center text-sm text-muted-foreground">Enter the latest six-digit code from your email.</p>
                <Label htmlFor="social-code" className="sr-only">Verification code</Label>
                <InputOTP id="social-code" maxLength={6} value={code} onChange={setCode} autoFocus>
                    <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map(index => <InputOTPSlot key={index} index={index} />)}</InputOTPGroup>
                </InputOTP>
            </>}
            <div className="min-h-10">
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </div>
            <Button type="submit" disabled={busy || sent && code.length !== 6}>{busy ? "Please wait…" : sent ? "Verify and sign in" : "Send verification code"}</Button>
            {sent && <Button type="button" variant="ghost" disabled={busy || started} onClick={() => void request("code")}>{started ? `Resend code (${secondsRemaining}s)` : "Resend code"}</Button>}
            <Button type="button" variant="ghost" disabled={busy} onClick={() => void request("cancel")}>Back to sign-in</Button>
        </form>
    )

    const returnUrl = typeof router.query.returnUrl === "string" ? `?returnUrl=${encodeURIComponent(router.query.returnUrl)}` : ""
    return <>
        {!session && !discoveryFailed && <div className="mt-6 flex w-full flex-col gap-3" aria-busy="true">
            {expectedProviders.map(provider => <Button key={provider} type="button" variant="outline" className="h-12 rounded-2xl" disabled>
                <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" aria-hidden="true" />
                Continue with {providerNames[provider]}
            </Button>)}
            {divider}
        </div>}
        {!!session?.providers.length && <div className="mt-6 flex w-full flex-col gap-3">
            {session.providers.map(provider => <Button key={provider} asChild variant="outline" className="h-12 rounded-2xl">
                <a href={`${endpoint}/${provider}/start${returnUrl}`} data-telemetry-action={`sign_in_${provider}`}>
                    <ProviderIcon provider={provider} />
                    Continue with {providerNames[provider]}
                </a>
            </Button>)}
            {divider}
        </div>}
        {error
            ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>
            : router.query.social === "error" && <p role="alert" className="mt-4 text-sm text-destructive">Social sign-in failed. Please try again or continue with email.</p>}
        <UserEmailForm className="mt-6 w-full sm:mt-8" />
    </>
}
