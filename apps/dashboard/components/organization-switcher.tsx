import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"
import { Switcher } from "./ui/switcher"

export default function OrganizationSwitcher({ className }: { className?: string }) {
    const { organizations, organization } = useSettingsState()
    const router = useRouter()

    if (!organizations || !organization) return null

    const items = organizations.map(o => ({ label: o.name, value: o.id, logo: o.logo_url }))
    const selected = { label: organization.name, value: organization.id, logo: organization.logo_url }

    return (
        <Switcher
            items={items}
            selected={selected}
            selectedHref={{
                pathname: "/organizations/[organization]",
                query: { organization: organization.name },
            }}
            groupHeading="Organizations"
            inputPlaceholder="Search organization..."
            emptyText="No organization found."
            ariaLabel="Select an organization"
            listClassName="styled-scroll"
            onSelect={(item) => {
                router.push({
                    pathname: "/organizations/[organization]",
                    query: { organization: item.label },
                })
            }}
            className={className}
        />
    )
}
