import type { ReactNode } from "react"
import Head from "next/head"
import Link from "next/link"
import { LayerswapMark } from "@/components/icons/LayerswapLogo"
import { ThemeProvider } from "@/components/theme-provider"
import { ThemeToggle } from "@/components/theme-toggle"
import { SiteFooter } from "@/components/site-footer"
import { TooltipProvider } from "@/components/ui/tooltip"

export function ClaimShell({ children, wallet }: { children: ReactNode; wallet?: ReactNode }) {
    const basePath = (process.env.NEXT_PUBLIC_APP_BASE_PATH || "").replace(/\/$/, "")
    return (
        <TooltipProvider><ThemeProvider>
            <Head>
                <title>Claim fees · Layerswap</title>
                <meta name="description" content="Connect your wallet to claim your allocated USDC on Base." />
                <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
                <link rel="icon" href={`${basePath}/favicon/favicon.ico?v=2`} />
            </Head>
            <div className="flex min-h-svh flex-col bg-background text-foreground">
                <header className="border-b">
                    <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
                        <Link href="/claim" prefetch={false} className="flex items-center gap-2 font-semibold rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                            <LayerswapMark className="size-7" aria-hidden="true" />
                            <span className="max-[420px]:sr-only">Layerswap</span>
                        </Link>
                        <div className="flex items-center gap-3">{wallet}<ThemeToggle /></div>
                    </div>
                </header>
                <main className="mx-auto w-full max-w-xl flex-1 px-4 py-12 sm:px-6 sm:py-20">
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Claim fees</h1>
                    <p className="mt-3 text-muted-foreground">Claim your allocated USDC on Base.</p>
                    <div className="mt-8">{children}</div>
                    <p className="mt-6 text-sm leading-6 text-muted-foreground">
                        Claims require ETH on Base for gas. Layerswap can adjust unclaimed allocations before you withdraw them.
                    </p>
                    <Link href="/earnings" prefetch={false} className="mt-6 inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">Back to earnings</Link>
                </main>
                <SiteFooter />
            </div>
        </ThemeProvider></TooltipProvider>
    )
}

export function ClaimLoading() {
    return <ClaimShell><div role="status" className="rounded-3xl border p-6 text-sm text-muted-foreground">Loading claims…</div></ClaimShell>
}
