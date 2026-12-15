import type { ReactElement } from "react"
import CopyButton from "@/components/ui/copy-button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export function ExtendedAddress({ address, copyable, renderTrigger }: {
    address: string; copyable?: boolean
    renderTrigger?: (label: string) => ReactElement
}) {
    const label = `${address.slice(0, 6)}…${address.slice(-4)}`
    const text = (
        <span className="font-mono"><span aria-hidden="true">{label}</span><span className="sr-only">{address}</span></span>
    )
    const trigger = renderTrigger ? renderTrigger(label) : copyable ? (
        <CopyButton toCopy={address} aria-label={`Copy address ${address}`} className="h-8 rounded-sm font-mono focus-visible:outline-2 focus-visible:outline-ring">{text}</CopyButton>
    ) : text
    return (
        <Tooltip>
            <TooltipTrigger asChild onFocus={event => {
                if (event.currentTarget.getAttribute("aria-haspopup") === "dialog") event.preventDefault()
            }}>
                {trigger}
            </TooltipTrigger>
            <TooltipContent className="max-w-[calc(100vw-2rem)] break-all font-mono">
                {address}
            </TooltipContent>
        </Tooltip>
    )
}
