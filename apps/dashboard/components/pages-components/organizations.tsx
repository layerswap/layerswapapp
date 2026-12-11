import { DashboardHeader } from "../header"
import { OrganizationCreateButton } from "../organization-create-button"
import { DashboardShell } from "../shell"
import { CreateItemDialog } from "../ui/create-item-dialog"
import { cn } from "@/lib/utils"
import { buttonVariants } from "../ui/button"
import { Icons } from "../icons"
import { useState } from "react"
import { OrganizationItem } from "../organization-item"
import { ButtonVariants } from "@/types"
import { EmptyPlaceholder } from "../empty-placeholder"
import { HugeiconsIcon } from "@hugeicons/react"
import { File01Icon } from "@hugeicons/core-free-icons"
import useSWR from "swr"
import { ApiResponse } from "@/models/ApiResponse"
import { apiClient, Organization } from "@/lib/layerSwapApiClient"

const OrganizationsPage = () => {
    const { data: organizationsData, isLoading: isOrganizationsLoading } = useSWR<ApiResponse<Organization[]>>('/organizations', apiClient.fetcher)
    const organizations = organizationsData?.data

    const [openDialog, setOpenDialog] = useState(false)
    const [newOrganizationName, setNewOrganizationName] = useState('')

    const NewButton = (variant?: ButtonVariants) => (
        <button
            className={cn(buttonVariants({ variant }), 'cursor-pointer')}
            onClick={() => setOpenDialog(true)}
        >
            <Icons.add className="mr-2 h-4 w-4" />
            New organization
        </button>
    )

    if (isOrganizationsLoading) return (
        <div className="divide-border-200 container divide-y overflow-hidden rounded-2xl border">
            <OrganizationItem.Skeleton />
            <OrganizationItem.Skeleton />
            <OrganizationItem.Skeleton />
            <OrganizationItem.Skeleton />
            <OrganizationItem.Skeleton />
        </div>
    )

    return (
        <>
            <DashboardShell className="container mb-5">
                <DashboardHeader heading="Organizations" text="Create and manage organizations.">
                    {NewButton('default')}
                </DashboardHeader>
                <div>
                    {organizations?.length ? (
                        <div className="divide-y divide-border overflow-hidden rounded-2xl border">
                            {organizations.map((o) => (
                                <OrganizationItem key={o.name} organization={o} />
                            ))}
                        </div>
                    ) : (
                        <EmptyPlaceholder>
                            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                                <HugeiconsIcon icon={File01Icon} className="h-10 w-10" />
                            </div>
                            <EmptyPlaceholder.Title>No organizations created</EmptyPlaceholder.Title>
                            <EmptyPlaceholder.Description>
                                You don&apos;t have any organizations yet.
                            </EmptyPlaceholder.Description>
                            {NewButton('outline')}
                        </EmptyPlaceholder>
                    )}
                </div>
            </DashboardShell>
            <CreateItemDialog
                open={openDialog}
                onOpenChange={setOpenDialog}
                title="New organization"
                inputLabel="Organization name"
                inputPlaceholder="Name of the organization"
                inputId="name"
                value={newOrganizationName}
                onValueChange={setNewOrganizationName}
                submitButton={
                    <OrganizationCreateButton
                        onSubmit={() => setOpenDialog(false)}
                        newOrganizationName={newOrganizationName}
                    />
                }
            />
        </>
    )
}

export default OrganizationsPage
