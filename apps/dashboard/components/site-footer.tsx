import * as React from "react"

import { cn } from "@/lib/utils"

export function SiteFooter({ className }: React.HTMLAttributes<HTMLElement>) {

  return (
    <footer className={cn(className)}>
      <div className="container flex flex-col items-center justify-between gap-4 py-5 md:h-16 md:flex-row md:py-0">
        <div className="flex w-full flex-col items-center gap-3 overflow-hidden md:grid md:grid-cols-3 md:gap-0">
          <div className="md:order-1 md:place-self-start">
            <p suppressHydrationWarning className="text-center text-xs text-muted-foreground leading-6">
              &copy; {new Date().getFullYear()} Layerswap Labs, Inc. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
