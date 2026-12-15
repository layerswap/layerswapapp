import { ReactNode } from "react"
import { GuardWrapper } from "@/components/guard-wrapper"
import { useSettingsState } from "@/context/settings"

const OrganizationWrapper = ({ children }: { children: ReactNode }) => {
    const { organization } = useSettingsState()
    return (
        <GuardWrapper resource={organization} resourceName="Organization" backPath="/organizations/list">
            {children}
        </GuardWrapper>
    )
}

export default OrganizationWrapper
