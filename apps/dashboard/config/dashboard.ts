import { DashboardConfig } from "@/types"
import { useRouter } from "next/router"

export const dashboardConfig = () => {

  const router = useRouter()

  let config: DashboardConfig

  return config = {
    sidebarNav: [
      {
        title: "Dashboard",
        href: {
          pathname: "/organizations/[organization]/[app]",
          query: { organization: router.query.organization?.toString(), app: router.query.app?.toString() }
        },
        icon: "post",
      },
      // {
      //   title: "Widget",
      //   href: {
      //     pathname: "/organizations/[organization]/[app]/widget",
      //     query: { organization: router.query.organization?.toString(), app: router.query.app?.toString() }

      //   },
      //   icon: "app",
      // },
      {
        title: "Webhooks",
        href: {
          pathname: "/organizations/[organization]/[app]/webhooks",
          query: { organization: router.query.organization?.toString(), app: router.query.app?.toString() }

        },
        icon: "webhook",
      },
      {
        title: "Settings",
        href: {
          pathname: "/organizations/[organization]/[app]/settings",
          query: { organization: router.query.organization?.toString(), app: router.query.app?.toString() }

        },
        icon: "settings",
      },
      {
        title: "Advanced",
        href: {
          pathname: "/organizations/[organization]/[app]/advanced",
          query: { organization: router.query.organization?.toString(), app: router.query.app?.toString() }
        },
        icon: "advanced",
      },
    ],
  }

}
