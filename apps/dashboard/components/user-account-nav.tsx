import { toast } from "sonner"
import Link from "next/link"
import { useState } from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import TokenService from "@/lib/TokenService"
import { UserType, useAuthDataUpdate, useAuthState } from "@/context/auth"
import { useRouter } from "next/router"
import { ThemeToggle } from "./theme-toggle"
import { SmartAvatar } from "./ui/smart-avatar"
import { siteConfig } from "@/config/site"
import { ScheduleCallDialog } from "./schedule-call-dialog"
import { TelegramChatTrigger } from "./telegram-chat-trigger"

export function UserAccountNav() {

  const { email } = useAuthState()
  const { setUserType } = useAuthDataUpdate()
  const router = useRouter()
  const [scheduleOpen, setScheduleOpen] = useState(false)

  const handleLogout = async () => {
    try { await TokenService.removeAuthData() }
    catch { toast.error("Could not sign out. Please retry."); return }
    if (router.pathname != '/') {
      router.push('/auth')
    }
    setUserType(UserType.NotAuthenticatedUser)
  }

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger>
        <SmartAvatar
          seed={email ?? ""}
          alt={email}
          className="h-6 w-6"
          fallbackStyle="bottts-neutral"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto text-muted-foreground" align="end">
        <div className="flex items-center justify-start gap-2 px-3 py-2">
          <div className="flex flex-col space-y-1 leading-none">
            <p className="text-sm text-muted-foreground">
              {email}
            </p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/organizations/list">Organizations</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/earnings" onNavigate={event => { if (router.pathname === "/earnings") event.preventDefault() }}>Earnings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault()
            setScheduleOpen(true)
          }}
          className="cursor-pointer md:hidden"
        >
          Schedule a call
        </DropdownMenuItem>
        <TelegramChatTrigger>
          {(open) => (
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault()
                open()
              }}
              className="cursor-pointer md:hidden"
            >
              Chat with us
            </DropdownMenuItem>
          )}
        </TelegramChatTrigger>
        {siteConfig.mainNav?.map((item) =>
          item.href ? (
            <DropdownMenuItem key={item.title} asChild className="md:hidden">
              <Link href={item.href} target={item.target} rel={item.target === "_blank" ? "noreferrer" : undefined}>
                {item.title}
              </Link>
            </DropdownMenuItem>
          ) : null
        )}
        <DropdownMenuSeparator />
        <div className="px-3 py-2 text-sm font-medium outline-none flex items-center justify-between gap-2">
          <p>Theme</p> <ThemeToggle />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={(event) => {
            event.preventDefault()
            handleLogout()
          }}
        >
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ScheduleCallDialog open={scheduleOpen} onOpenChange={setScheduleOpen} />
    </>
  )
}
