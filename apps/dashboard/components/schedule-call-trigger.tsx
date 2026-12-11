import { ReactNode, useState } from "react"
import { ScheduleCallDialog } from "./schedule-call-dialog"

interface ScheduleCallTriggerProps {
    children: (open: () => void) => ReactNode
}

export function ScheduleCallTrigger({ children }: ScheduleCallTriggerProps) {
    const [open, setOpen] = useState(false)
    return (
        <>
            {children(() => setOpen(true))}
            <ScheduleCallDialog open={open} onOpenChange={setOpen} />
        </>
    )
}
