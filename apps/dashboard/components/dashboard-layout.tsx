import { dashboardConfig } from "@/config/dashboard"
import { ReactNode, useEffect, useState } from "react"
import { DashboardNav } from "./nav"
import { DashboardConfig } from "@/types"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet"
import { Button } from "./ui/button"
import { HugeiconsIcon } from "@hugeicons/react"
import { Menu01Icon } from "@hugeicons/core-free-icons"
import { useRouter } from "next/router"

export default function DashboardLayout({ children, configs }: { children: ReactNode, configs?: DashboardConfig }) {
    const items = configs?.sidebarNav ?? dashboardConfig().sidebarNav
    const [open, setOpen] = useState(false)
    const router = useRouter()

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
                        <div className="px-3 pb-6">
                            <DashboardNav items={items} />
                        </div>
                    </SheetContent>
                </Sheet>
            </div>
            <aside className="hidden w-[200px] h-fit flex-col md:flex sticky top-[89px] gap-2 pt-0.5">
                <DashboardNav items={items} />
            </aside>
            <main className="flex w-full min-w-0 flex-1 flex-col overflow-hidden px-0.5">
                {children}
            </main>
        </div>
    )
}
