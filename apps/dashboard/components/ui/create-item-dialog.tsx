import { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./dialog"
import { Label } from "./label"
import { Input } from "./input"
import { buttonVariants } from "./button"

interface CreateItemDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    title: string
    inputLabel: string
    inputPlaceholder: string
    inputId: string
    value: string
    onValueChange: (value: string) => void
    submitButton: ReactNode
    footerClassName?: string
}

export function CreateItemDialog({
    open,
    onOpenChange,
    title,
    inputLabel,
    inputPlaceholder,
    inputId,
    value,
    onValueChange,
    submitButton,
    footerClassName,
}: CreateItemDialogProps) {
    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="text-lg">{title}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-2">
                    <Label htmlFor={inputId} className="text-left">{inputLabel}</Label>
                    <Input
                        required
                        id={inputId}
                        placeholder={inputPlaceholder}
                        type="text"
                        autoComplete="off"
                        size={100}
                        onChange={(e) => onValueChange(e.target.value)}
                        value={value}
                        className="h-11 px-4"
                    />
                </div>
                <DialogFooter className={footerClassName ?? "gap-2 sm:gap-2"}>
                    <button
                        className={cn(buttonVariants({ variant: 'secondary' }), 'cursor-pointer')}
                        onClick={() => onOpenChange(false)}
                    >
                        Cancel
                    </button>
                    {submitButton}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
