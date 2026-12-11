import { useEffect, useState } from "react"
import useSWR from "swr"
import { HugeiconsIcon } from "@hugeicons/react"
import { Copy01Icon, SquareLock01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { EmptyPlaceholder } from "@/components/empty-placeholder"
import { DashboardHeader } from "@/components/header"
import { Icons } from "@/components/icons"
import { DashboardShell } from "@/components/shell"
import { Button, ButtonContent } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useApiCall } from "@/hooks/useApiCall"
import useCopyClipboard from "@/hooks/useCopyClipboard"
import { apiClient } from "@/lib/layerSwapApiClient"
import { useAuthState } from "@/context/auth"
import { cn } from "@/lib/utils"
import { ApiResponse } from "@/models/ApiResponse"

const permissions = [
    { label: "Create and edit apps, get app API keys", allowed: true },
    { label: "Read swaps and statistics", allowed: true },
    { label: "Delete apps, invite or remove members", allowed: false },
    { label: "Change webhooks or agent keys", allowed: false },
]

export default function AgentAccess() {
    const { email } = useAuthState()
    const [dialog, setDialog] = useState<{ key?: string; replaced?: boolean }>()
    const [isCopied, copy] = useCopyClipboard(1500)
    const { data: response, error, isLoading, isValidating, mutate } = useSWR<ApiResponse<{ has_agent_key: boolean }>>("/auth/agent/keys", apiClient.fetcher)
    const hasKey = !!response?.data?.has_agent_key
    const unavailable = !!error || !!response?.error

    useEffect(() => setDialog(undefined), [email])

    const { execute: createKey, loading } = useApiCall(
        () => apiClient.CreateAgentKeyAsync(),
        {
            onSuccess: (response) => {
                if (!response.data?.agent_key) return
                setDialog({ key: response.data.agent_key, replaced: hasKey })
                void mutate()
            },
        }
    )
    const busy = loading || isValidating

    return (
        <DashboardShell className="w-full min-w-0 pb-5">
            <div className="grid gap-1">
                <DashboardHeader heading="Agent access" />
                <p className="text-sm text-muted-foreground sm:text-[15px]">Let an AI agent sign in to your Layerswap account.</p>
            </div>
            {unavailable ? <EmptyPlaceholder role="status">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                    <Icons.warning className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
                </div>
                <EmptyPlaceholder.Title>Agent key unavailable</EmptyPlaceholder.Title>
                <EmptyPlaceholder.Description>We couldn’t load your agent key. Please try again.</EmptyPlaceholder.Description>
                <Button type="button" variant="outline" disabled={isValidating} aria-busy={isValidating} onClick={() => { void mutate() }}>
                    <ButtonContent loading={isValidating}>Try again</ButtonContent>
                </Button>
            </EmptyPlaceholder> : <Card>
                <CardHeader>
                    <CardTitle>Agent key</CardTitle>
                    <CardDescription>One key for your whole account.</CardDescription>
                    {!isLoading && <CardAction>
                        <Badge variant="secondary" className={cn("h-6 gap-1.5 rounded-full px-2.5",
                            hasKey ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>
                            {hasKey && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
                            {hasKey ? "Active" : "Not created"}
                        </Badge>
                    </CardAction>}
                </CardHeader>
                <CardContent>
                    {isLoading ? <Skeleton className="h-11 w-full rounded-lg" /> :
                        <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-muted px-3.5 py-2 text-sm text-muted-foreground">
                            {hasKey ? <>
                                <span className="min-w-0 truncate font-mono tracking-widest" aria-hidden="true">••••••••••••••••••••••••••••</span>
                                <span className="flex shrink-0 items-center gap-1.5 text-xs sm:text-sm">
                                    <HugeiconsIcon icon={SquareLock01Icon} className="size-3.5" aria-hidden="true" />
                                    Can’t be shown again
                                </span>
                            </> : "No key yet"}
                        </div>}
                </CardContent>
                <CardFooter>
                    {!isLoading && <p className="mr-auto min-w-0 flex-1 text-sm text-muted-foreground">
                        {hasKey ? "Lost it? Replace it. Agents using the current key are signed out." : "Shown once, right after creation."}
                    </p>}
                    <Button type="button" disabled={busy} aria-busy={busy} onClick={() => hasKey ? setDialog({}) : void createKey()}>
                        <ButtonContent loading={busy}>{isLoading ? "Loading" : hasKey ? "Replace key" : "Create key"}</ButtonContent>
                    </Button>
                </CardFooter>
            </Card>}
            <Card className="gap-4 pb-0 sm:gap-4 sm:pb-0">
                <CardHeader>
                    <CardTitle>Permissions</CardTitle>
                    <CardDescription>The agent acts as you, with these limits.</CardDescription>
                </CardHeader>
                <ul className="divide-y border-t">
                    {permissions.map(({ label, allowed }) => <li key={label} className="flex min-h-12 items-center gap-3 px-4 py-3 sm:px-6">
                        <HugeiconsIcon icon={allowed ? Tick02Icon : SquareLock01Icon} aria-hidden="true"
                            className={`size-4 shrink-0 ${allowed ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`} />
                        <span className={allowed ? "" : "text-muted-foreground"}>
                            <span className="sr-only">{allowed ? "Allowed: " : "Not allowed: "}</span>{label}
                        </span>
                    </li>)}
                </ul>
            </Card>
            {dialog && <Dialog open onOpenChange={open => { if (!open && !loading) setDialog(undefined) }}>
                <DialogContent className="sm:max-w-[520px]" showCloseButton={false}>
                    <DialogHeader>
                        <DialogTitle>{dialog.key ? "Save your agent key" : "Replace agent key?"}</DialogTitle>
                        <DialogDescription>{dialog.key ? "This is the only time it’s shown." : "The current key stops working and agents using it are signed out."}</DialogDescription>
                    </DialogHeader>
                    {dialog.key && <div className="flex min-w-0 items-center gap-2">
                        <Input aria-label="Agent key" readOnly value={dialog.key} className="h-10 font-mono text-sm"
                            autoComplete="off" spellCheck={false} onFocus={event => event.currentTarget.select()} />
                        <Button type="button" size="lg" onClick={() => copy(dialog.key ?? "")}>
                            <HugeiconsIcon icon={isCopied ? Tick02Icon : Copy01Icon} className="size-3.5" />
                            {isCopied ? "Copied" : "Copy"}
                        </Button>
                    </div>}
                    <DialogFooter className="-mx-6 -mb-6 flex-row flex-wrap items-center justify-end border-t px-6 py-3">
                        {dialog.key && dialog.replaced && <p className="mr-auto min-w-0 flex-1 text-xs text-muted-foreground">Previous key and its agent sessions are no longer valid.</p>}
                        <Button type="button" variant="secondary" className="rounded-xl" disabled={loading} onClick={() => setDialog(undefined)}>{dialog.key ? "Done" : "Cancel"}</Button>
                        {!dialog.key && <Button type="button" disabled={loading} aria-busy={loading} onClick={() => void createKey()}>
                            <ButtonContent loading={loading}>Replace key</ButtonContent>
                        </Button>}
                    </DialogFooter>
                </DialogContent>
            </Dialog>}
        </DashboardShell>
    )
}
