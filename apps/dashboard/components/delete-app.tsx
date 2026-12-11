import { cn } from "@/lib/utils"
import { Icons } from "./icons"
import { buttonVariants } from "./ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card"
import { apiClient } from "@/lib/layerSwapApiClient"
import { useState } from "react"
import { useRouter } from "next/router"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog"
import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"
import { useSettingsState } from "@/context/settings"
import { useApiCall } from "@/hooks/useApiCall"

const DeleteApp = () => {

    const { app, organization } = useSettingsState()
    const router = useRouter()
    const [openAlertDialog, setOpenAlertDialog] = useState(false)

    const { execute, loading } = useApiCall(
        async () => {
            if (!app || !organization) throw new Error("App or organization missing")
            return apiClient.DeleteAppAsync(organization.id, app.id)
        },
        {
            onSuccess: () => {
                if (!organization) return
                router.push({
                    pathname: "/organizations/[organization]",
                    query: { organization: organization.name },
                })
            },
            successToast: { title: "Successful request", description: "Your app was deleted" },
        }
    )

    return (
        <>
            <Card className="ring-destructive/30 dark:ring-destructive/40">
                <CardHeader>
                    <CardTitle>Delete App</CardTitle>
                    <CardDescription>
                        This will archive your app from the dashboard. If you&apos;ll need to recover it, please contact to our support team.
                    </CardDescription>
                </CardHeader>
                <CardFooter className="-mb-6 bg-destructive/10 border-t border-destructive/30 dark:border-destructive/40 pb-6">
                    <button
                        type="submit"
                        className={cn(buttonVariants({ variant: 'destructive' }))}
                        onClick={() => setOpenAlertDialog(true)}
                    >
                        <span>Delete</span>
                    </button>
                </CardFooter>
            </Card>
            <AlertDialog open={openAlertDialog} onOpenChange={setOpenAlertDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete your app.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
                        <AlertDialogAction disabled={loading} onClick={() => execute()} className={cn(buttonVariants({ variant: 'destructive' }))}>
                            {loading ?
                                <>
                                    <HugeiconsIcon icon={Loading03Icon} className="mr-2 h-4 w-4 animate-spin" />
                                    Please wait
                                </>
                                :
                                <>
                                    <Icons.trash className="mr-2 h-4 w-4" />
                                    <span>Delete</span>
                                </>
                            }
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}

export default DeleteApp
