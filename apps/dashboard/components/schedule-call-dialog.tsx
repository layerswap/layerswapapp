import { useEffect } from "react"
import Cal, { getCalApi } from "@calcom/embed-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"

const CAL_NAMESPACE = "layerswap-demo"
const CAL_LINK = "babgev/layerswap-demo"

interface ScheduleCallDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function ScheduleCallDialog({ open, onOpenChange }: ScheduleCallDialogProps) {
    useEffect(() => {
        if (!open) return
        ;(async () => {
            const cal = await getCalApi({ namespace: CAL_NAMESPACE })
            cal("ui", { hideEventTypeDetails: false, layout: "month_view" })
        })()
    }, [open])

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="h-[85vh] max-w-[calc(100%-1rem)] gap-3 p-0 sm:h-[680px] sm:max-w-[900px]">
                <DialogHeader className="px-4 pt-5 sm:px-6 sm:pt-6">
                    <DialogTitle className="text-lg">Schedule a call</DialogTitle>
                </DialogHeader>
                <div className="min-h-0 flex-1 overflow-hidden px-1 pb-1 sm:px-2 sm:pb-2">
                    <Cal
                        namespace={CAL_NAMESPACE}
                        calLink={CAL_LINK}
                        style={{ width: "100%", height: "100%", overflow: "scroll" }}
                        config={{ layout: "month_view", useSlotsViewOnSmallScreen: "true" }}
                    />
                </div>
            </DialogContent>
        </Dialog>
    )
}
