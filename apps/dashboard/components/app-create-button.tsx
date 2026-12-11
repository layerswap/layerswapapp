import { cn } from "@/lib/utils"
import { ButtonProps, buttonVariants } from "@/components/ui/button"
import { Icons } from "@/components/icons"
import { apiClient, App, CreateApp, Organization } from "@/lib/layerSwapApiClient"
import { ButtonVariants } from "@/types"
import { useApiCall } from "@/hooks/useApiCall"

interface AppCreateButtonProps extends ButtonProps { }

export function AppCreateButton({
    appCreateParams,
    organization,
    onSubmit,
    className,
    variant,
    label,
    ...props
}: { appCreateParams: CreateApp, organization: Organization, onSubmit: (response: App) => void, className?: string, variant?: ButtonVariants, label?: string, props?: AppCreateButtonProps }) {

    const normalizedDisplayName = appCreateParams.display_name.trim().replace(/\s+/g, " ")

    const { execute, loading } = useApiCall(
        () => apiClient.CreateAppAsync(
            { ...appCreateParams, display_name: normalizedDisplayName },
            organization.id
        ),
        {
            onSuccess: (response) => {
                if (response?.data) onSubmit(response.data)
            },
            errorToast: { description: "Your app was not created. Please try again." },
        }
    )

    return (
        <button
            onClick={() => execute()}
            className={cn(
                buttonVariants({ variant }),
                { "cursor-not-allowed opacity-60": loading },
                className
            )}
            disabled={loading || normalizedDisplayName.length === 0}
            {...props}
        >
            {loading ? (
                <Icons.spinner className="animate-spin" />
            ) : (
                <Icons.add />
            )}
            {label ?? "New app"}
        </button>
    )
}
