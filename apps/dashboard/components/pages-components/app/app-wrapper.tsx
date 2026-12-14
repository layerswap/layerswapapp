import { ReactNode } from "react"
import { GuardWrapper } from "@/components/guard-wrapper"
import { useSettingsState } from "@/context/settings"

const AppWrapper = ({ children }: { children: ReactNode }) => {
    const { app, organization } = useSettingsState()
    return (
        <GuardWrapper resource={app} resourceName="App" backPath={`/organizations/${organization?.name}`}>
            {children}
        </GuardWrapper>
    )
}

export default AppWrapper
