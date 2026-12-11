import { apiClient } from "@/lib/layerSwapApiClient"
import { useSettingsState } from "@/context/settings"
import { LogoUploadCard } from "./logo-upload-card"

const OrganizationLogo = () => {
    const { organization } = useSettingsState()

    if (!organization) return

    return (
        <LogoUploadCard
            title="Organization Logo"
            description="Update your organization logo."
            successDescription="Your organization logo was updated"
            upload={(formData) => apiClient.UpdateOrganizationLogo(organization.id, formData)}
        />
    )
}

export default OrganizationLogo
