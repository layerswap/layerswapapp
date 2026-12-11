import Breadcrumb from "./breadcrumb"
import Link from "next/link"
import { UserType, useAuthState } from "@/context/auth"
import { cn } from "@/lib/utils"
import { buttonVariants } from "./ui/button"
import { UserAccountNav } from "./user-account-nav"

export function SiteHeader() {
  const { userType } = useAuthState()

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background">
      <div className="container flex h-14 items-center gap-2 sm:h-16 sm:gap-4">
        <div className="min-w-0 flex-1 overflow-hidden">
          <Breadcrumb />
        </div>
        {userType !== undefined && (
          <nav className="flex shrink-0 items-center">
            {userType === UserType.AuthenticatedUser ? <UserAccountNav /> : (
              <Link href="/auth" className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "px-4")}>
                Login
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}
