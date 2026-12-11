import { DashboardShell } from "../../shell"
import Dashboard from "./dashboard"
import AppWrapper from "./app-wrapper"
import OrganizationWelcomeDialog from "@/components/organization-welcome-dialog"

const AppPage = () => {

    return (
        <AppWrapper>
            <DashboardShell>
                <Dashboard />
                <OrganizationWelcomeDialog />
            </DashboardShell >
        </AppWrapper>
    )
}

export default AppPage
