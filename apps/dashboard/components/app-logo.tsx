import { apiClient } from "@/lib/layerSwapApiClient"
import { useSettingsState } from "@/context/settings"
import { LogoUploadCard } from "./logo-upload-card"

const AppLogo = () => {
    const { app, organization } = useSettingsState()

    if (!app || !organization) return

    return (
        <LogoUploadCard
            title="App Logo"
            description="Upload a logo that represents your product or service."
            successDescription="Your app logo was updated"
            upload={(formData) => apiClient.UpdateAppLogo(organization.id, app.id, formData)}
        />
    )
}

export default AppLogo
