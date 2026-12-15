import { ReactNode, useCallback, useState } from "react"
import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"
import { chatPath } from "@/lib/authReturnUrl"
import { telegramInviteUrl } from "@/lib/supportChat"
import { TelegramChatDialog } from "./telegram-chat-dialog"

interface TelegramChatTriggerProps {
    children: (open: () => void) => ReactNode
}

export function TelegramChatTrigger({ children }: TelegramChatTriggerProps) {
    const router = useRouter()
    const { organization } = useSettingsState()
    const [open, setOpen] = useState(false)

    const inviteHash = organization?.telegram_group_invite_hash

    const handleOpen = useCallback(() => {
        if (inviteHash) {
            window.open(telegramInviteUrl(inviteHash), "_blank", "noopener,noreferrer")
            return
        }
        // Pages without an organization in the URL (such as the organization list) can't name one for
        // the chat; the chat page uses the default organization instead.
        if (!organization) {
            void router.push(chatPath)
            return
        }
        setOpen(true)
    }, [inviteHash, organization, router])

    return (
        <>
            {children(handleOpen)}
            {!inviteHash && organization && <TelegramChatDialog open={open} onOpenChange={setOpen} />}
        </>
    )
}
