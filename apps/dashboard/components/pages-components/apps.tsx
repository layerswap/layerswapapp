import { EmptyPlaceholder } from "../empty-placeholder"
import { DashboardHeader } from "../header"
import { DashboardShell } from "../shell"
import { CreateItemDialog } from "../ui/create-item-dialog"
import { cn } from "@/lib/utils"
import { buttonVariants } from "../ui/button"
import { Icons } from "../icons"
import { useState } from "react"
import { ButtonVariants } from "@/types"
import { AppItem } from "../app-item"
import { AppCreateButton } from "../app-create-button"
import FirstAppCard from "@/components/first-app-card"
import { LoadingFallback } from "@/components/ui/loading-fallback"
import { useRouter } from "next/router"
import { HugeiconsIcon } from "@hugeicons/react"
import { File01Icon } from "@hugeicons/core-free-icons"
import { apiClient, App } from "@/lib/layerSwapApiClient"
import OrganizationWrapper from "./organization-wrapper"
import { useSettingsState } from "@/context/settings"
import useSWR from "swr"
import { ApiResponse } from "@/models/ApiResponse"

const AppsPage = () => {
    const { organization } = useSettingsState()

    const { data: appsData, isLoading: isAppsLoading, mutate: appsMutate } = useSWR<ApiResponse<App[]>>(organization && `/organizations/${organization?.id}/apps`, apiClient.fetcher)
    const apps = appsData?.data

    const [openDialog, setOpenDialog] = useState(false)
    const [newAppName, setNewAppName] = useState('')
    const [isRedirecting, setIsRedirecting] = useState(false)
    const router = useRouter()

    const NewButton = (variant?: ButtonVariants) => (
        <button
            className={cn(buttonVariants({ variant }), 'cursor-pointer')}
            onClick={() => setOpenDialog(true)}
            disabled={isAppsLoading}
        >
            <Icons.add className="mr-2 h-4 w-4" />
            New App
        </button>
    )

    const onSubmit = async () => {
        setOpenDialog(false)
        await appsMutate()
    }

    const onFirstAppCreated = (app: App) => {
        setIsRedirecting(true)
        router
            .push({
                pathname: "/organizations/[organization]/[app]",
                query: { organization: organization?.name, app: app.display_name },
            })
            .catch(() => setIsRedirecting(false))
    }

    return (
        <OrganizationWrapper>
            <DashboardShell>
                {isAppsLoading ? (
                    <DashboardHeader.Skeleton />
                ) : !apps?.length && organization ? null : (
                    <DashboardHeader heading="Apps" text="Create and manage apps.">
                        {NewButton('default')}
                    </DashboardHeader>
                )}
                {
                    isRedirecting ?
                        <LoadingFallback isLoading />
                        : isAppsLoading ?
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 xl:grid-cols-5 xl:gap-x-8">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <AppItem.Skeleton key={i} />
                            ))}
                        </div>
                        :
                        <div>
                            {apps?.length ? (
                                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 xl:grid-cols-5 xl:gap-x-8 pb-0.5">
                                    {apps.map((app) => (
                                        <AppItem key={app.id} organizationName={organization?.name} app={app} />
                                    ))}
                                </div>
                            ) : organization ? (
                                <FirstAppCard organization={organization} onCreated={onFirstAppCreated} />
                            ) : (
                                <EmptyPlaceholder>
                                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                                        <HugeiconsIcon icon={File01Icon} className="h-10 w-10" />
                                    </div>
                                    <EmptyPlaceholder.Title>No apps created</EmptyPlaceholder.Title>
                                    <EmptyPlaceholder.Description>
                                        You don&apos;t have any apps yet. Create one to get started.
                                    </EmptyPlaceholder.Description>
                                </EmptyPlaceholder>
                            )}
                        </div>
                }
            </DashboardShell>
            {organization?.id ? (
                <CreateItemDialog
                    open={openDialog}
                    onOpenChange={setOpenDialog}
                    title="New app"
                    inputLabel="App name"
                    inputPlaceholder="Name of the app"
                    inputId="app"
                    value={newAppName}
                    onValueChange={setNewAppName}
                    submitButton={
                        <AppCreateButton
                            onSubmit={onSubmit}
                            organization={organization}
                            appCreateParams={{ display_name: newAppName, is_wallet: false }}
                        />
                    }
                />
            ) : null}
        </OrganizationWrapper>
    )
}

export default AppsPage
