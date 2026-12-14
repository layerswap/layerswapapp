import { type ReactElement, type ReactNode, type SyntheticEvent, useRef, useState } from "react"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import useWindowDimensions from "@/hooks/useWindowDimensions"

type MobileTooltipProps = {
    trigger: ReactElement
    children: ReactNode
}

export default function MobileTooltip({ children, trigger }: MobileTooltipProps) {
    const { isMobile } = useWindowDimensions()
    const [open, setOpen] = useState(false)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const keepOpen = (event: SyntheticEvent) => { event.preventDefault(); setOpen(true) }

    if (isMobile) {
        return (
            <Popover>
                <PopoverTrigger asChild>{trigger}</PopoverTrigger>
                <PopoverContent side="top" className="inline-flex w-fit max-w-xs flex-row items-center gap-1.5 bg-foreground px-3 py-1.5 text-xs text-background shadow-none ring-0">
                    {children}
                </PopoverContent>
            </Popover>
        )
    }

    return (
        <Tooltip open={open} onOpenChange={setOpen} delayDuration={150}>
            <TooltipTrigger ref={triggerRef} asChild onPointerDown={keepOpen} onClick={keepOpen}>{trigger}</TooltipTrigger>
            <TooltipContent side="top" className="max-w-[300px] text-sm"
                onPointerDownOutside={event => { if (triggerRef.current?.contains(event.target as Node)) event.preventDefault() }}>
                {children}
            </TooltipContent>
        </Tooltip>
    )
}
