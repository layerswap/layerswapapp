import { EmptyPlaceholder } from "@/components/empty-placeholder"
import { DashboardHeader } from "@/components/header"
import { DashboardShell } from "@/components/shell"
import { ButtonContent, buttonVariants } from "@/components/ui/button"
import CopyButton from "@/components/ui/copy-button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { WebhookItem } from "@/components/webhook-item"
import { apiClient, Webhook } from "@/lib/layerSwapApiClient"
import { useApiCall } from "@/hooks/useApiCall"
import { cn } from "@/lib/utils"
import { ApiResponse } from "@/models/ApiResponse"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { HugeiconsIcon } from "@hugeicons/react"
import { File01Icon, Loading03Icon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import useSWR from "swr"
import AppWrapper from "./app-wrapper"
import { useSettingsState } from "@/context/settings"

const Webhooks = () => {
    const { organization, app } = useSettingsState()
    const [openDialog, setOpenDialog] = useState(false)
    const [selectedWebhook, setSelectedWebhook] = useState<Webhook>()
    const [url, setUrl] = useState('')

    const { data: webhooksData, isLoading: isWebhooksLoading, mutate } = useSWR<ApiResponse<Webhook[]>>(`/organizations/${organization?.id}/app/${app?.id}/webhooks`, apiClient.fetcher)
    const webhooks = webhooksData?.data

    const handleOpenWebhookDialog = (webhook: Webhook) => {
        setOpenDialog(true)
        setSelectedWebhook(webhook)
    }

    const { execute: handleCreateWebhook, loading } = useApiCall(
        async () => {
            if (!app || !organization) throw new Error("App or organization missing")
            return apiClient.CreateWebhookAsync({ url }, organization.id, app.id)
        },
        {
            onSuccess: (res) => {
                if (res.data) handleOpenWebhookDialog(res.data)
                void mutate()
                setUrl('')
            },
            successToast: { title: "Webhook added successfully" },
        }
    )

    return (
        <AppWrapper>
            <DashboardShell className="w-full min-w-0">
                <DashboardHeader
                    heading="Webhooks"
                    text="Add and manage webhook settings."
                />
                {
                    (!app || !organization) ?
                        <div className="flex flex-col justify-center items-center h-full pt-20"><HugeiconsIcon icon={Loading03Icon} className="animate-spin" /></div>
                        :
                        <div className="space-y-6 mb-5">
                            <div className="space-y-2">
                                <Card>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <h2 className="text-lg font-semibold"> Add Webhook </h2>
                                        </div>
                                        <Input value={url} onChange={v => setUrl(v.target.value)} placeholder="https://my-app.com/webhooks" />
                                    </CardContent>
                                    <CardFooter>
                                        <p className="mr-auto text-sm text-muted-foreground">Events are sent as <code>POST</code> requests to this URL.</p>
                                        <button
                                            type="submit"
                                            className={cn(buttonVariants())}
                                            onClick={() => handleCreateWebhook()}
                                            disabled={!url || loading}
                                            aria-busy={loading}
                                        >
                                            <ButtonContent loading={loading}>Create Webhook</ButtonContent>
                                        </button>
                                    </CardFooter>
                                </Card>
                            </div>


                            <div className="space-y-2">
                                <h2 className="text-lg font-semibold">
                                    Webhooks
                                </h2>
                                {
                                    isWebhooksLoading ?
                                        <div className="divide-y divide-border overflow-hidden rounded-2xl border">
                                            <WebhookItem.Skeleton />
                                            <WebhookItem.Skeleton />
                                            <WebhookItem.Skeleton />
                                        </div>
                                        :
                                        webhooks?.length ?

                                            <div className="divide-y divide-border overflow-hidden rounded-2xl border">
                                                {webhooks?.map((web) => (
                                                    <WebhookItem onWebhookSelect={handleOpenWebhookDialog} key={web.id} webhook={web} onSubmit={mutate} />
                                                ))}
                                            </div>
                                            :
                                            <EmptyPlaceholder className="min-h-[200px] rounded-2xl">
                                                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                                                    <HugeiconsIcon icon={File01Icon} className="h-10 w-10" />
                                                </div>
                                                <EmptyPlaceholder.Title>No webhooks created</EmptyPlaceholder.Title>
                                                <EmptyPlaceholder.Description>
                                                    You don&apos;t have any webhooks yet.
                                                </EmptyPlaceholder.Description>
                                            </EmptyPlaceholder>
                                }
                            </div>
                        </div>
                }
            </DashboardShell>
            <Dialog onOpenChange={setOpenDialog} open={openDialog}>
                <DialogContent className="sm:max-w-[550px]">
                    <DialogHeader>
                        <DialogTitle>Webhook</DialogTitle>
                    </DialogHeader>
                    <dl className="grid gap-4">
                        <div className="space-y-2">
                            <dt className="text-sm font-medium text-muted-foreground">Webhook ID</dt>
                            <dd className="flex items-center justify-between gap-2 w-full p-3 border border-border rounded-lg">
                                <p className="min-w-0 break-all font-mono text-sm">
                                    {selectedWebhook?.id}
                                </p>
                                <CopyButton toCopy={selectedWebhook?.id || ''} />
                            </dd>
                        </div>
                        <div className="space-y-2">
                            <dt className="text-sm font-medium text-muted-foreground">Secret</dt>
                            <dd className="flex items-center justify-between gap-2 w-full p-3 border border-border rounded-lg">
                                <p className="min-w-0 break-all font-mono text-sm">
                                    {selectedWebhook?.secret}
                                </p>
                                <CopyButton toCopy={selectedWebhook?.secret || ''} />
                            </dd>
                        </div>
                    </dl>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <button
                            className={cn(
                                buttonVariants(),
                                'cursor-pointer'
                            )}
                            onClick={() => setOpenDialog(false)}
                        >
                            Done
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppWrapper>
    )
}

export default Webhooks
