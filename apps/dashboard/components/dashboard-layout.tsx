import { dashboardConfig } from "@/config/dashboard"
import { ReactNode, useEffect, useState } from "react"
import { DashboardNav } from "./nav"
import { DashboardConfig, SidebarNavItem } from "@/types"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet"
import { Button } from "./ui/button"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowUpRight01Icon, BookOpen01Icon, BubbleChatIcon, Calendar03Icon, Key01Icon, Menu01Icon } from "@hugeicons/core-free-icons"
import { useRouter } from "next/router"
import Link from "next/link"
import { UserType, useAuthState } from "@/context/auth"
import { siteConfig } from "@/config/site"
import { ScheduleCallTrigger } from "./schedule-call-trigger"
import { TelegramChatTrigger } from "./telegram-chat-trigger"
import { cn } from "@/lib/utils"

const organizationListNav: SidebarNavItem[] = [
    { title: "Organizations", href: { pathname: "/organizations/list" }, icon: "app" },
]

function SidebarContent({ items }: { items: SidebarNavItem[] }) {
    const { userType } = useAuthState()
    const agentAccessActive = useRouter().pathname === "/account/agent-access"
    const linkClassName = "flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-muted-foreground hover:bg-accent/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:py-2"

    return (
        <div className="flex h-full min-h-0 flex-col gap-2">
            <div className="min-h-0 flex-1 overflow-y-auto">
                <DashboardNav items={items} />
            </div>
            <nav aria-label="Account and resources" className="grid shrink-0 gap-1 border-t pt-3">
                <Link href="/account/agent-access" aria-current={agentAccessActive ? "page" : undefined}
                    className={cn(linkClassName, agentAccessActive && "bg-accent text-foreground")}>
                    <HugeiconsIcon icon={Key01Icon} className="size-4 shrink-0" />
                    Agent access
                </Link>
                {userType === UserType.AuthenticatedUser && (
                    <ScheduleCallTrigger>
                        {(open) => (
                            <button type="button" onClick={open} className={linkClassName}>
                                <HugeiconsIcon icon={Calendar03Icon} className="size-4 shrink-0" />
                                Schedule a call
                            </button>
                        )}
                    </ScheduleCallTrigger>
                )}
                {siteConfig.mainNav.map((item) => (
                    <Link key={item.title} href={item.href} target={item.target} rel="noreferrer" className={linkClassName}>
                        <HugeiconsIcon icon={BookOpen01Icon} className="size-4 shrink-0" />
                        <span className="truncate">{item.title}</span>
                        <HugeiconsIcon icon={ArrowUpRight01Icon} className="ml-auto size-4 shrink-0 opacity-60" aria-hidden="true" />
                    </Link>
                ))}
                {userType === UserType.AuthenticatedUser && (
                    <TelegramChatTrigger>
                        {(open) => (
                            <button type="button" onClick={open} className={linkClassName}>
                                <HugeiconsIcon icon={BubbleChatIcon} className="size-4 shrink-0" />
                                <span className="truncate">Chat with us</span>
                                <HugeiconsIcon icon={ArrowUpRight01Icon} className="ml-auto size-4 shrink-0 opacity-60" aria-hidden="true" />
                            </button>
                        )}
                    </TelegramChatTrigger>
                )}
            </nav>
        </div>
    )
}

export default function DashboardLayout({ children, configs }: { children: ReactNode, configs?: DashboardConfig }) {
    const appConfig = dashboardConfig()
    const [open, setOpen] = useState(false)
    const router = useRouter()
    const items = configs?.sidebarNav ?? (router.pathname.includes("[app]") ? appConfig.sidebarNav : organizationListNav)

    useEffect(() => {
        setOpen(false)
    }, [router.asPath])

    return (
        <div className="container grid flex-1 content-start auto-rows-min gap-4 md:grid-cols-[200px_1fr] md:gap-12">
            <div className="flex items-center justify-between md:hidden">
                <Sheet open={open} onOpenChange={setOpen}>
                    <SheetTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            className="inline-flex items-center gap-2"
                            aria-label="Open navigation"
                        >
                            <HugeiconsIcon icon={Menu01Icon} className="size-4" />
                            <span className="text-sm font-medium">Menu</span>
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="left" className="w-72 max-w-[85vw] p-0">
                        <SheetHeader>
                            <SheetTitle>Navigation</SheetTitle>
                        </SheetHeader>
                        <div className="min-h-0 flex-1 px-3 pb-4">
                            <SidebarContent items={items} />
                        </div>
                    </SheetContent>
                </Sheet>
            </div>
            <aside aria-label="Main navigation" className="sticky top-[89px] hidden h-[calc(100dvh-89px)] w-[200px] flex-col gap-2 pt-0.5 pb-4 md:flex">
                <SidebarContent items={items} />
            </aside>
            <main className="flex w-full min-w-0 flex-1 flex-col overflow-hidden px-0.5">
                {children}
            </main>
        </div>
    )
}
