import { toast } from "sonner"
import Link from "next/link"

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

export function UserAccountNav() {

  const { email } = useAuthState()
  const { setUserType } = useAuthDataUpdate()
  const router = useRouter()

  const handleLogout = async () => {
    try { await TokenService.removeAuthData() }
    catch { toast.error("Could not sign out. Please retry."); return }
    if (router.pathname != '/') {
      router.push('/auth')
    }
    setUserType(UserType.NotAuthenticatedUser)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Account menu" className="cursor-pointer">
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
  )
}
