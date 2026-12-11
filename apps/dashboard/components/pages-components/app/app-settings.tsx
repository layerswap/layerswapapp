import DeleteApp from "@/components/delete-app";
import { DashboardHeader } from "../../header";
import { DashboardShell } from "../../shell";
import UpdateAppName, { UpdateAppWalletIntegration } from "../../update-app-name";
import AppWrapper from "./app-wrapper";
import AppLogo from "@/components/app-logo";

export default function AppSettingsPage() {

  return (
    <AppWrapper>
      <DashboardShell className="w-full min-w-0">
        <DashboardHeader
          heading="Settings"
          text="Manage account and website settings."
        />
        <div className="space-y-5 mb-5">
          <UpdateAppName />
          <AppLogo />
          <UpdateAppWalletIntegration />
          <DeleteApp />
        </div>
      </DashboardShell>
    </AppWrapper>
  )
}
