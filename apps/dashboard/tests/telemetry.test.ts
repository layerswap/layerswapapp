import { expect, it, vi } from "vitest"
import { dashboardRoute, describeEndpoint } from "@/lib/telemetry"

it("names requests without ids, addresses or other query values", () => {
    expect(describeEndpoint("PUT", "/organizations/12/app/34/webhooks/5f1c")).toEqual({
        operation: "PUT /organizations/:id/app/:id/webhooks/:id", organization_id: "12", app_id: "34",
    })
    expect(describeEndpoint("GET", "/integrator-fees/pending?address=0x2222").operation).toBe("GET /integrator-fees/pending")
})

it.each([
    ["/organizations/Acme/Widget/webhooks", "/organizations/[organization]/[app]/webhooks"],
    ["/organizations/Acme/settings", "/organizations/[organization]/settings"],
    ["/organizations/list", "/organizations/list"],
    ["/claim/", "/claim"],
    ["/_next/data/build/organizations/Acme/Widget.json", "/[path]"],
    ["/organizations/Acme/Widget/settings/Secret", "/[path]"],
])("reports %s as its route template", (path, route) => expect(dashboardRoute(path)).toBe(route))

it("applies the same templates under a base path", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_BASE_PATH", "/dashboard")
    vi.resetModules()
    const { dashboardRoute } = await import("@/lib/telemetry")
    vi.unstubAllEnvs()
    expect(dashboardRoute("/dashboard/organizations/Acme")).toBe("/organizations/[organization]")
    expect(dashboardRoute("/dashboard/_next/data/build/organizations/Acme.json")).toBe("/[path]")
})
