import { DashboardShell } from "../../shell"
import Dashboard from "./dashboard"
import AppWrapper from "./app-wrapper"

const AppPage = () => {

    return (
        <AppWrapper>
            <DashboardShell>
                <Dashboard />
            </DashboardShell >
        </AppWrapper>
    )
}

export default AppPage