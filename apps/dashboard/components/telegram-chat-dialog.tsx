import { useCallback, useState } from "react"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "./ui/dialog"
import { Button } from "./ui/button"
import { useSettingsState } from "@/context/settings"
import { toast } from "@/components/ui/use-toast"
import { requestSupportChat, supportChatFallbackError, telegramInviteUrl } from "@/lib/supportChat"

interface TelegramChatDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function TelegramChatDialog({ open, onOpenChange }: TelegramChatDialogProps) {
    const { organization, setTelegramGroupInviteHash } = useSettingsState()
    const [isPending, setIsPending] = useState(false)

    const handleConfirm = useCallback(async () => {
        if (isPending) return

        if (!organization) {
            toast({ variant: "destructive", description: "Select an organization to open a support chat." })
            return
        }

        // Group is one-per-org: if a hash is already stored on the org, reuse it
        // directly without touching the serverless function.
        if (organization.telegram_group_invite_hash) {
            window.open(telegramInviteUrl(organization.telegram_group_invite_hash), "_blank", "noopener,noreferrer")
            onOpenChange(false)
            return
        }

        setIsPending(true)
        try {
            const result = await requestSupportChat(organization)
            if (result.ok) {
                setTelegramGroupInviteHash(organization.id, result.inviteHash)
                window.open(telegramInviteUrl(result.inviteHash), "_blank", "noopener,noreferrer")
                onOpenChange(false)
                return
            }
            if (result.status === 401) {
                toast({ variant: "destructive", description: "Please sign in to open a support chat." })
                return
            }
            if (result.status === 429) {
                toast({ description: result.error ?? "You already have a chat open — check Telegram." })
                onOpenChange(false)
                return
            }
            toast({ variant: "destructive", description: result.error ?? supportChatFallbackError })
        } finally {
            setIsPending(false)
        }
    }, [isPending, onOpenChange, organization, setTelegramGroupInviteHash])

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[calc(100%-1rem)] sm:max-w-[440px]">
                <DialogHeader>
                    <DialogTitle>Chat with us on Telegram</DialogTitle>
                    <DialogDescription className="pt-2 text-sm leading-relaxed">
                        We&apos;ll create a new private Telegram group just for you and the Layerswap
                        team. You&apos;ll get an invite link that opens Telegram and
                        drops you straight into the conversation.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-2">
                    <Button
                        variant="secondary"
                        onClick={() => onOpenChange(false)}
                        disabled={isPending}
                    >
                        Cancel
                    </Button>
                    <Button onClick={handleConfirm} disabled={isPending}>
                        {isPending ? "Opening chat…" : "Open chat"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
