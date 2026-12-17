import { cn } from "@/lib/utils"
import { buttonVariants } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { apiClient, Member } from "@/lib/layerSwapApiClient"
import { useState } from "react"
import { Icons } from "./icons"
import useSWR from "swr"
import { ApiResponse } from "@/models/ApiResponse"
import { useAuthState } from "@/context/auth"
import { HugeiconsIcon } from "@hugeicons/react"
import { CrownIcon } from "@hugeicons/core-free-icons"
import { ListItemSkeleton } from "./ui/list-item-skeleton"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog"
import { Label } from "./ui/label"
import { Input } from "./ui/input"
import { Dialog as DialogPrimitive } from "radix-ui"
const DialogClose = DialogPrimitive.Close
import { userAuthSchema } from "@/lib/validations/auth"
import * as z from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useSettingsState } from "@/context/settings"
import { useApiCall } from "@/hooks/useApiCall"

type FormData = z.infer<typeof userAuthSchema>

const OrganizationMembers = () => {
    const { organization } = useSettingsState()
    const { email } = useAuthState()

    if (!organization) return

    const [openInviteDialog, setOpenInviteDialog] = useState(false)
    const { data: membersData, isLoading: isMembersLoading, mutate } = useSWR<ApiResponse<Member[]>>(`/organizations/${organization.id}/users`, apiClient.fetcher)
    const members = membersData?.data

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<FormData>({
        resolver: zodResolver(userAuthSchema),
    })

    const { execute: handleDeleteUser, loading: deleteLoading } = useApiCall(
        (user_id: number) => apiClient.DeleteMemberAsync(organization.id, user_id),
        {
            onSuccess: () => { mutate() },
            successToast: { title: "Successful request", description: "User was deleted" },
        }
    )

    const { execute: handleInviteMember, loading: inviteLoading } = useApiCall(
        (data: FormData) => apiClient.InviteMemberAsync(organization.id, { email: data.email }),
        {
            onSuccess: () => {
                void mutate()
                setOpenInviteDialog(false)
            },
            successToast: { title: "Successful request", description: "User was invited" },
        }
    )

    return (
        <>
            <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-[6px]">
                        <CardTitle>Members</CardTitle>
                        <CardDescription>
                            Manage and invite Team Members
                        </CardDescription>
                    </div>
                    <button onClick={() => setOpenInviteDialog(true)} className={cn(buttonVariants(), "w-full shrink-0 sm:w-auto")} >
                        Invite member
                    </button>
                </CardHeader>
                <CardContent>
                    <div className="divide-border-200 divide-y overflow-hidden rounded-2xl border">
                        {
                            isMembersLoading ?
                                <>
                                    <ListItemSkeleton />
                                    <ListItemSkeleton />
                                    <ListItemSkeleton />
                                </>
                                :
                                members?.map(m => (
                                    <div className="px-4 py-3 sm:h-14 sm:py-0 flex gap-3 justify-between items-center" key={m.user_id}>
                                        <p className="min-w-0 break-all sm:break-normal sm:truncate">{m.email}</p>
                                        {
                                            m.is_admin &&
                                            <HugeiconsIcon icon={CrownIcon} className="text-muted-foreground h-4 w-4 shrink-0" />
                                        }
                                        {
                                            (email === members.find(m => m.is_admin)?.email && email !== m.email) &&
                                            <button disabled={deleteLoading} onClick={() => handleDeleteUser(m.user_id)} className={cn(buttonVariants({ variant: 'destructive', size: 'sm' }), "shrink-0")}>
                                                {deleteLoading && (
                                                    <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
                                                )}
                                                Remove
                                            </button>
                                        }
                                    </div>
                                ))
                        }
                    </div>
                </CardContent>
            </Card>
            <Dialog onOpenChange={setOpenInviteDialog} open={openInviteDialog}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="text-lg">Invite member</DialogTitle>
                        <p className="text-sm text-muted-foreground">
                            Send an invite link to a team member by email.
                        </p>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="email">
                            Email
                        </Label>
                        <Input
                            id="email"
                            placeholder="name@example.com"
                            type="email"
                            inputMode="email"
                            autoCapitalize="none"
                            autoComplete="email"
                            autoCorrect="off"
                            disabled={inviteLoading}
                            aria-invalid={!!errors.email}
                            aria-describedby={errors.email ? "invite-email-error" : undefined}
                            className="h-11 px-4"
                            {...register("email")}
                        />
                        <div className="min-h-4">
                            {errors?.email && (
                                <p id="invite-email-error" role="alert" className="px-1 text-xs text-destructive">
                                    {errors.email.message}
                                </p>
                            )}
                        </div>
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
                        <button disabled={inviteLoading} onClick={handleSubmit((data) => handleInviteMember(data))} className={cn(buttonVariants())}>
                            {inviteLoading && (
                                <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Invite
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}

export default OrganizationMembers
