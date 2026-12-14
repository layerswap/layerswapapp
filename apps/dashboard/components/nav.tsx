import Link from "next/link"

import { cn } from "@/lib/utils"
import { Icons } from "@/components/icons"
import { SidebarNavItem } from "@/types"
import { useRouter } from "next/router"

interface DashboardNavProps {
  items: SidebarNavItem[]
}

export function DashboardNav({ items }: DashboardNavProps) {
  const router = useRouter()

  if (!items?.length) {
    return null
  }

  return (
    <nav className="grid items-start gap-2">
      {items.map((item, index) => {
        const Icon = Icons[item.icon || "arrowRight"]
        const isActive = router.pathname === item.href?.pathname
        return (
          item.href && (
            <Link key={index} href={item.disabled ? "/" : item.href} aria-current={isActive ? "page" : undefined}>
              <span
                className={cn(
                  "group flex items-center rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent/50 md:py-2",
                  isActive ? "bg-accent text-foreground" : "text-muted-foreground",
                  item.disabled && "cursor-not-allowed opacity-80"
                )}
              >
                <Icon className="mr-2 h-4 w-4" />
                <span>{item.title}</span>
              </span>
            </Link>
          )
        )
      })}
    </nav>
  )
}
