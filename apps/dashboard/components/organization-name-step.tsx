import { FormEvent, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"
import {
    cleanOrganizationName,
    createDefaultOrganization,
    emailOrganizationName,
    organizationNameMaxLength,
} from "@/lib/defaultOrganization"
import { Organization } from "@/lib/layerSwapApiClient"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"

const accountError = "We couldn't set up your dashboard account. Please try again."

function apiErrorMessage(error: unknown): string | undefined {
    const message = (error as { response?: { data?: { error?: { message?: unknown } } } })?.response?.data?.error?.message
    return typeof message === "string" && message.trim() ? message : undefined
}

interface OrganizationNameStepProps {
    /** Names the organization after the email when the user skips. */
    email: string | undefined
    onCreated: (organization: Organization) => void | Promise<void>
}

/**
 * A new user's first organization, which they may name or skip. Its name is also the title of the
 * Telegram support chat created for it later. Skipping names it after the email, as before this step.
 * Every failure stays on the step, so the user can change the name or skip.
 */
export function OrganizationNameStep({ email, onCreated }: OrganizationNameStepProps) {
    const [name, setName] = useState("")
    const [saving, setSaving] = useState<"name" | "skip">()
    const [error, setError] = useState<string>()

    async function create(typedName: string | undefined) {
        const organizationName = typedName ?? (email ? emailOrganizationName(email) : undefined)
        if (!organizationName) {
            setError(accountError)
            return
        }
        setSaving(typedName ? "name" : "skip")
        setError(undefined)
        let organization: Organization | undefined
        try {
            organization = await createDefaultOrganization(organizationName)
        } catch (failure) {
            // A refused name (taken, or not allowed) is the user's to change.
            setError(typedName ? apiErrorMessage(failure) ?? "We couldn't use that name. Try another one, or skip." : accountError)
            setSaving(undefined)
            return
        }
        if (!organization) {
            setError(accountError)
            setSaving(undefined)
            return
        }
        await onCreated(organization)
    }

    const submit = (event: FormEvent) => {
        event.preventDefault()
        const typedName = cleanOrganizationName(name)
        if (!typedName) return
        if (!/^[a-zA-Z0-9-]+$/.test(typedName)) {
            setError("Only letters, numbers and hyphens are allowed.")
            return
        }
        void create(typedName)
    }

    return (
        <form onSubmit={submit} className="flex w-full flex-col items-center text-center">
            <h1 className="mt-5 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                Name your organization
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
                We&apos;ll use it for your dashboard and your Telegram chat with our team.
                It&apos;s optional, and you can rename the organization later in settings.
            </p>
            <Label htmlFor="organization-name" className="sr-only">Organization name</Label>
            <Input
                id="organization-name"
                value={name}
                onChange={event => {
                    setName(event.target.value)
                    setError(undefined)
                }}
                placeholder="Company or project name"
                maxLength={organizationNameMaxLength}
                autoComplete="organization"
                autoFocus
                disabled={!!saving}
                aria-invalid={!!error}
                aria-describedby={error ? "organization-name-error" : undefined}
                className="mt-6 h-12 rounded-2xl px-4 text-base"
            />
            <div className="min-h-10 w-full pt-2">
                {error && (
                    <p id="organization-name-error" role="alert" className="px-1 text-left text-xs text-destructive">
                        {error}
                    </p>
                )}
            </div>
            <Button
                type="submit"
                size="lg"
                className="mt-3 h-12 w-full rounded-2xl"
                disabled={!!saving || !cleanOrganizationName(name)}
            >
                {saving === "name"
                    ? <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" aria-label="Saving" />
                    : "Continue"}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="lg"
                className="mt-2 w-full"
                disabled={!!saving}
                onClick={() => void create(undefined)}
            >
                {saving === "skip"
                    ? <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" aria-label="Saving" />
                    : "Skip"}
            </Button>
        </form>
    )
}
