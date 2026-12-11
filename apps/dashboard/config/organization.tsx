import { DashboardConfig } from "@/types"
import { useRouter } from "next/router"

export const organizationConfig = () => {

  const router = useRouter()

  let config: DashboardConfig

  return config = {
    sidebarNav: [
      {
        title: "Apps",
        href: {
          pathname: "/organizations/[organization]",
          query: { organization: router.query.organization?.toString() }
        },
        icon: "post",
      },
      {
        title: "Settings",
        href: {
          pathname: "/organizations/[organization]/settings",
          query: { organization: router.query.organization?.toString() }

        },
        icon: "settings",
      },
    ],
  }

}
