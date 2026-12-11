import { cn } from "@/lib/utils"
import { HugeiconsIcon } from "@hugeicons/react"
import { GlobeIcon, Loading03Icon } from "@hugeicons/core-free-icons"
import { Icons } from "./icons"
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog"
import { buttonVariants } from "./ui/button"
import { ListItemSkeleton } from "./ui/list-item-skeleton"
import { apiClient, Webhook } from "@/lib/layerSwapApiClient"
import { useState } from "react"
import { EmptyApiResponse } from "@/models/ApiResponse"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Dialog as DialogPrimitive } from "radix-ui"
const DialogClose = DialogPrimitive.Close
import { useSettingsState } from "@/context/settings"
import { useApiCall } from "@/hooks/useApiCall"

export function WebhookItem({ webhook, onSubmit, onWebhookSelect }: { webhook: Webhook, onSubmit: (response: EmptyApiResponse) => void, onWebhookSelect: (webhook: Webhook) => void }) {
    const { app, organization } = useSettingsState()
    const [openAlertDialog, setOpenAlertDialog] = useState(false)
    const [openEditDialog, setOpenEditDialog] = useState(false)
    const [url, setUrl] = useState('')

    const { execute: handleDelete, loading: deletionLoading } = useApiCall(
        async () => {
            if (!app || !organization) throw new Error("App or organization missing")
            return apiClient.DeleteWebhookAsync(webhook.id, organization.id, app.id)
        },
        {
            onSuccess: (res) => {
                onSubmit(res)
                setOpenAlertDialog(false)
            },
            successToast: { title: "Removed Webhook successfully." },
        }
    )

    const { execute: handleEdit, loading: editLoading } = useApiCall(
        async () => {
            if (!app || !organization) throw new Error("App or organization missing")
            return apiClient.UpdateWebhookAsync(webhook.id, organization.id, app.id, { url })
        },
        {
            onSuccess: (res) => {
                onSubmit(res)
                setOpenEditDialog(false)
            },
            successToast: { title: "Webhook updated successfully." },
        }
    )

    return (
        <>
            <div className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border">
                        <HugeiconsIcon icon={GlobeIcon} className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="min-w-0 break-all">
                        {webhook.url}
                    </p>
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-md border transition-colors hover:bg-muted">
                        <Icons.ellipsis className="h-4 w-4" />
                        <span className="sr-only">Open</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="text-muted-foreground">
                        <DropdownMenuItem onSelect={() => setOpenEditDialog(true)}>
                            Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onWebhookSelect(webhook)}>
                            Show secret
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="flex cursor-pointer items-center text-destructive focus:text-destructive"
                            onSelect={() => setOpenAlertDialog(true)}
                        >
                            Delete
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            <AlertDialog open={openAlertDialog} onOpenChange={setOpenAlertDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove Webhook</AlertDialogTitle>
                        <AlertDialogDescription>
                            The Webhook <span className="text-primary break-all">{webhook.url}</span> will be permanently deleted. Are you sure you want to continue?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deletionLoading}>Cancel</AlertDialogCancel>
                        <button disabled={deletionLoading} onClick={() => handleDelete()} className={cn(buttonVariants({ variant: 'destructive' }))}>
                            {deletionLoading ?
                                <>
                                    <HugeiconsIcon icon={Loading03Icon} className="mr-2 h-4 w-4 animate-spin" />
                                    Please wait
                                </>
                                :
                                <>
                                    <Icons.trash className="mr-2 h-4 w-4" />
                                    <span>Remove</span>
                                </>
                            }
                        </button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <Dialog onOpenChange={setOpenEditDialog} open={openEditDialog}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg">Webhook</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="webhook-url">Endpoint</Label>
                        <Input id="webhook-url" value={url} onChange={v => setUrl(v.target.value)} placeholder="https://my-app.com/webhooks" className="h-11 px-4" />
                    </div>

                    <DialogFooter className="gap-2 sm:gap-2">
                        <DialogClose
                            className={cn(
                                buttonVariants({ variant: 'secondary' }),
                                'cursor-pointer'
                            )}
                        >
                            Cancel
                        </DialogClose>
                        <button
                            type="submit"
                            className={cn(buttonVariants())}
                            onClick={() => handleEdit()}
                            disabled={!url || editLoading}
                        >
                            {editLoading && (
                                <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            <span>Update Webhook</span>
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}

WebhookItem.Skeleton = ListItemSkeleton
