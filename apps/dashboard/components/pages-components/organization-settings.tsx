import { DashboardShell } from "../shell";
import { DashboardHeader } from "../header";
import UpdateOrganizationName from "../update-organization-name";
import OrganizationMembers from "../organization-members";
import OrganizationLogo from "../organization-logo";
import OrganizationWrapper from "./organization-wrapper";

export default function OrganizationSettingsPage() {

    return (
        <OrganizationWrapper>
            <DashboardShell className="w-full min-w-0">
                <DashboardHeader
                    heading="Settings"
                    text="Manage organization settings."
                />
                <div className="space-y-5 mb-5">
                    <UpdateOrganizationName />
                    <OrganizationLogo />
                    <OrganizationMembers />
                </div>
            </DashboardShell>
        </OrganizationWrapper>

    )
}
