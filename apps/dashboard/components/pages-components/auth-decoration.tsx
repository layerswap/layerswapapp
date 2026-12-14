import * as React from "react"
import type { AuthSwap } from "@/lib/getAuthPageProps"

type AuthDecorationProps = {
    swaps?: AuthSwap[]
}

export function AuthDecoration({ swaps }: AuthDecorationProps) {
    const items = swaps ?? []

    return (
        <div className="relative flex h-full w-full flex-col overflow-hidden p-4 sm:p-6 md:justify-between md:p-8 lg:p-10 xl:p-12 2xl:p-16">
            <p className="font-mono text-[10px] tracking-tight text-muted-foreground sm:text-xs">
                Recent cross-chain swap activity
            </p>

            <div
                className="mt-3 min-h-0 flex-1 overflow-hidden md:hidden"
                style={{
                    maskImage:
                        "linear-gradient(to bottom, black 0%, black 65%, transparent 100%)",
                    WebkitMaskImage:
                        "linear-gradient(to bottom, black 0%, black 65%, transparent 100%)",
                }}
            >
                <div className="flex flex-col gap-1 font-mono text-[10px] leading-tight tracking-tight text-muted-foreground/90">
                    {items.map((s) => (
                        <div key={s.id} className="flex items-center gap-2 whitespace-nowrap">
                            <span className="shrink-0 text-muted-foreground/50">#{s.id}</span>
                            <span className="truncate">{s.from}</span>
                            <span className="shrink-0 tabular-nums">
                                {s.sourceAmount} {s.sourceAsset}
                            </span>
                            <span className="shrink-0 text-muted-foreground/40">→</span>
                            <span className="truncate">{s.to}</span>
                            <span className="ml-auto shrink-0 tabular-nums">
                                {s.destAmount} {s.destAsset}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="my-auto hidden py-12 md:block">
                <div className="font-mono text-[11px] leading-relaxed tracking-tight text-muted-foreground/90">
                    <div className="grid grid-cols-[auto_auto_auto_auto_auto_auto] gap-x-3 gap-y-1.5 whitespace-nowrap 2xl:grid-cols-[auto_auto_auto_auto_auto_auto_auto]">
                        {items.map((s) => (
                            <React.Fragment key={s.id}>
                                <span className="text-muted-foreground/50">#{s.id}</span>
                                <span>{s.from}</span>
                                <span className="tabular-nums">
                                    {s.sourceAmount} {s.sourceAsset}
                                </span>
                                <span className="hidden text-muted-foreground/70 2xl:inline">
                                    {s.hashFrom}
                                </span>
                                <span className="text-muted-foreground/50">
                                    → Layerswap →
                                </span>
                                <span>{s.to}</span>
                                <span className="tabular-nums">
                                    {s.destAmount} {s.destAsset}
                                </span>
                            </React.Fragment>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}
