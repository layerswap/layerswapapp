import Link from "next/link"
import { LogoSymbol } from "./icons/LayerswapSymbol"
import { useRouter } from "next/router"
import { siteConfig } from "@/config/site"
import OrganizationSwitcher from "./organization-switcher"
import AppSwitcher from "./app-switcher"
import { useSettingsState } from "@/context/settings"
import {
    Breadcrumb as BreadcrumbRoot,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbSeparator,
} from "./ui/breadcrumb"

export default function Breadcrumb() {
    const { organization, app } = useSettingsState()
    const router = useRouter()

    const isRoot =
        router.pathname === "/" ||
        router.pathname === "/organizations" ||
        router.pathname === "/organizations/list"

    return (
        <BreadcrumbRoot className="min-w-0">
            <BreadcrumbList className="flex-nowrap gap-1.5 sm:gap-2.5">
                <BreadcrumbItem className="shrink-0">
                    <BreadcrumbLink asChild>
                        <Link
                            href="/organizations"
                            className="flex items-center gap-2 text-foreground"
                        >
                            <LogoSymbol className="h-6 w-6 shrink-0" />
                            {isRoot && (
                                <span className="hidden font-bold sm:inline">{siteConfig.name}</span>
                            )}
                        </Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>
                {router.pathname === "/earnings" && (
                    <>
                        <BreadcrumbSeparator className="shrink-0" />
                        <BreadcrumbItem><span className="font-medium text-foreground">Earnings</span></BreadcrumbItem>
                    </>
                )}
                {organization && (
                    <>
                        <BreadcrumbSeparator className="shrink-0" />
                        <BreadcrumbItem className="min-w-0 max-w-[32vw] sm:max-w-none truncate">
                            <OrganizationSwitcher />
                        </BreadcrumbItem>
                    </>
                )}
                {app && (
                    <>
                        <BreadcrumbSeparator className="shrink-0" />
                        <BreadcrumbItem className="min-w-0 max-w-[32vw] sm:max-w-none truncate">
                            <AppSwitcher />
                        </BreadcrumbItem>
                    </>
                )}
            </BreadcrumbList>
        </BreadcrumbRoot>
    )
}
