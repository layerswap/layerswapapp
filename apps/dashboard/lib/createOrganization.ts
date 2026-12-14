import { apiClient, type App, type Organization } from "@/lib/layerSwapApiClient"
import { toast } from "@/components/ui/use-toast"

export async function createOrganization(name: string) {
    const result = await apiClient.CreateOrganizationAsync({ name })
    if (result.error || !result.data) return { ...result, app: undefined }

    let app: App | undefined
    try {
        const created = await apiClient.CreateAppAsync({ display_name: "My app", is_wallet: false }, result.data.id)
        if (created.error || !created.data) throw new Error("App creation failed")
        app = created.data
    } catch {
        toast({ title: "Organization created", description: "We couldn’t create your first app. You can create it here.", variant: "destructive" })
    }
    return { ...result, app }
}

export function createdOrganizationUrl(organization: Organization, app?: App) {
    const path = `/organizations/${encodeURIComponent(organization.name)}`
    return app ? `${path}/${encodeURIComponent(app.display_name)}?welcome=1` : path
}
