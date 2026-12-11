import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"
import { Switcher } from "./ui/switcher"

export default function AppSwitcher({ className }: { className?: string }) {
    const { app, organization, organizations } = useSettingsState()
    const router = useRouter()
    const apps = organizations.find(o => organization?.id === o.id)?.apps

    if (!apps || !app) return null

    const items = apps.map(a => ({ label: a.display_name, value: a.id, logo: a.logo }))
    const selected = { label: app.display_name, value: app.id, logo: app.logo }

    return (
        <Switcher
            items={items}
            selected={selected}
            selectedHref={{
                pathname: "/organizations/[organization]/[app]",
                query: { organization: organization?.name, app: app.display_name },
            }}
            groupHeading="Apps"
            inputPlaceholder="Search app..."
            emptyText="No app found."
            ariaLabel="Select an app"
            onSelect={(item) => {
                const appData = apps.find(a => a.id === item.value)
                router.push({
                    pathname: "/organizations/[organization]/[app]",
                    query: { organization: organization?.name, app: appData?.display_name },
                })
            }}
            className={className}
        />
    )
}
