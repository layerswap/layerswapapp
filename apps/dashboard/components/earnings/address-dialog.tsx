import { isAxiosError } from "axios"
import { useForm } from "react-hook-form"
import { isAddress } from "viem"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ExtendedAddress } from "@/components/extended-address"
import { useApiCall } from "@/hooks/useApiCall"
import { apiClient, type TrackedAddress, type TrackedAddressInput } from "@/lib/layerSwapApiClient"

const LABEL_LIMIT = 32
export type AddressAction = { kind: "add"; entry: null } | { kind: "edit" | "remove"; entry: TrackedAddress }
export function AddressDialog({ action, entries, onClose, onSaved }: {
    action: AddressAction; entries: TrackedAddress[]
    onClose: () => void; onSaved: () => void
}) {
    const { entry, kind } = action
    const removing = kind === "remove"
    const { register, handleSubmit, watch, formState: { errors } } = useForm<TrackedAddressInput>({
        defaultValues: { address: entry?.address ?? "", label: entry?.label ?? "" },
    })
    const labelLength = watch("label")?.length ?? 0
    const problem = errors.address?.message ?? errors.label?.message
    const { execute: save, loading } = useApiCall(
        (input: TrackedAddressInput) => action.kind === "remove"
            ? apiClient.DeleteTrackedAddressAsync(action.entry.id)
            : apiClient.SaveTrackedAddressAsync(input, entry?.id),
        {
            onSuccess: onSaved,
            onError: error => {
                if (isAxiosError(error) && error.response?.status === 404) onSaved()
            },
        }
    )

    return (
        <Dialog open onOpenChange={open => { if (!open && !loading) onClose() }}>
            <DialogContent showCloseButton={!loading}>
                <DialogHeader>
                    <DialogTitle>{removing ? "Remove address?" : entry ? "Edit address" : "Add address"}</DialogTitle>
                    <DialogDescription>
                        {removing ? <>Remove {entry.label || <ExtendedAddress address={entry.address} />} from your watchlist. Its funds and claim eligibility are unaffected.</> : "Track any EVM address. A wallet connection is only needed to claim."}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit(save)} className="grid gap-2" noValidate>
                    {!removing && <fieldset disabled={loading} className="grid min-w-0 gap-2">
                        <Label htmlFor="tracked-address">EVM address</Label>
                        <Input {...register("address", {
                            setValueAs: (value: string) => value.trim(),
                            required: "Enter an EVM address.",
                            validate: {
                                valid: value => isAddress(value) || "Enter a valid EVM address.",
                                untracked: value => !entries.some(other => other.id !== entry?.id && other.address.toLowerCase() === value.toLowerCase()) || "This address is already tracked.",
                            },
                        })} id="tracked-address" placeholder="0x…" autoComplete="off" spellCheck={false}
                            className="font-mono" aria-invalid={!!errors.address} aria-describedby={errors.address ? "tracked-address-error" : undefined} />
                        <div className="flex items-center justify-between gap-3 pt-3">
                            <Label htmlFor="tracked-label">Label <span className="font-normal text-muted-foreground">(optional)</span></Label>
                            {labelLength >= LABEL_LIMIT - 8 && <span className={labelLength > LABEL_LIMIT ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{labelLength} / {LABEL_LIMIT}</span>}
                        </div>
                        <Input {...register("label", {
                            setValueAs: (value: string) => value.trim() || null,
                            maxLength: { value: LABEL_LIMIT, message: `Label must be at most ${LABEL_LIMIT} characters.` },
                        })} id="tracked-label" placeholder="e.g. Fee collector" aria-invalid={!!errors.label}
                            aria-describedby={errors.label ? "tracked-address-error" : undefined} />
                        {problem && <p id="tracked-address-error" role="alert" className="px-1 text-xs text-destructive">{problem}</p>}
                    </fieldset>}
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={loading} onClick={onClose}>Cancel</Button>
                        <Button type="submit" variant={removing ? "destructive" : "default"} disabled={loading}>{loading ? "Saving…" : removing ? "Remove" : "Save"}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
