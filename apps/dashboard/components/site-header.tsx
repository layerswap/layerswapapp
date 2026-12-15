import { siteConfig } from "@/config/site"
import { UserType, useAuthState } from "@/context/auth"
import { UserAccountNav } from "./user-account-nav"
import Link from "next/link"
import { useRouter } from "next/router"
import { buttonVariants } from "./ui/button"
import { cn } from "@/lib/utils"
import Breadcrumb from "./breadcrumb"
import { ScheduleCallTrigger } from "./schedule-call-trigger"
import { TelegramChatTrigger } from "./telegram-chat-trigger"

export function SiteHeader() {

  const { userType } = useAuthState()
  const router = useRouter()

  const docsNav = siteConfig.mainNav?.find((item) => item.title === "Documentation")
  const otherNav = siteConfig.mainNav?.filter((item) => item.title !== "Documentation") ?? []

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background">
      <div className="container flex h-14 sm:h-16 items-center gap-2 sm:gap-4">
        <div className="min-w-0 flex-1 overflow-hidden">
          <Breadcrumb />
        </div>
        {
          userType !== undefined &&
          <div className="flex shrink-0 items-center gap-3 sm:gap-6">
            <nav className="hidden md:flex items-center gap-6">
              {userType === UserType.AuthenticatedUser && (
                <Link href="/earnings" onNavigate={event => { if (router.pathname === "/earnings") event.preventDefault() }} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Earnings</Link>
              )}
              {docsNav?.href && (
                <Link
                  href={docsNav.href}
                  target={docsNav.target}
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  {docsNav.title}
                </Link>
              )}
              {userType === UserType.AuthenticatedUser && (
                <>
                  <ScheduleCallTrigger>
                    {(open) => (
                      <button
                        type="button"
                        onClick={open}
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        Schedule a call
                      </button>
                    )}
                  </ScheduleCallTrigger>
                  <TelegramChatTrigger>
                    {(open) => (
                      <button
                        type="button"
                        onClick={open}
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        Chat with us
                      </button>
                    )}
                  </TelegramChatTrigger>
                </>
              )}
              {otherNav.map(
                (item) =>
                  item.href && (
                    <Link
                      key={item.title}
                      href={item.href}
                      target={item.target}
                      className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {item.title}
                    </Link>
                  )
              )}
            </nav>
            <nav className="flex items-center">
              {userType === UserType.AuthenticatedUser ?
                <UserAccountNav />
                :
                <Link
                  href={'/auth'}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "px-4"
                  )}
                >
                  Login
                </Link>}
            </nav>
          </div>
        }
      </div>
    </header>
  )
}
