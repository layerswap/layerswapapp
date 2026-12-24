import Link from "next/link"

import { Skeleton } from "./ui/skeleton"
import { App } from "@/lib/layerSwapApiClient"
import { SmartAvatar } from "./ui/smart-avatar"
import { Card, CardContent } from "./ui/card"

interface AppItemProps {
    app: Pick<App, "client_id" | "api_key" | 'display_name' | "id" | "is_wallet" | 'logo'>
    organizationName: string | undefined
}

export function AppItem({ app, organizationName }: AppItemProps) {
    return (
        <Link
            href={{
                pathname: `/organizations/[organization]/[app]`,
                query: { organization: organizationName, app: app.display_name },
            }}
            className="group block focus-visible:outline-none"
        >
            <Card className="transition-all hover:-translate-y-0.5 hover:shadow-lg hover:ring-primary/40 dark:hover:ring-primary/40 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                <CardContent className="flex flex-col items-center gap-3 py-2 sm:gap-4">
                    <SmartAvatar
                        src={app.logo}
                        seed={app.display_name}
                        className="h-16 w-16 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
                    />
                    <span className="w-full text-center text-base font-semibold truncate sm:text-lg lg:text-xl">
                        {app.display_name}
                    </span>
                </CardContent>
            </Card>
        </Link>
    )
}

AppItem.Skeleton = function AppItemSkeleton() {
    return (
        <Card>
            <CardContent className="flex flex-col items-center gap-3 py-2 sm:gap-4">
                <Skeleton className="h-16 w-16 rounded-full sm:h-20 sm:w-20 lg:h-24 lg:w-24" />
                <Skeleton className="h-6 w-20 max-w-full sm:h-7 sm:w-24" />
            </CardContent>
        </Card>
    )
}
