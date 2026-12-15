import { expect, it } from "vitest"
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
])("reports %s as its route template", (path, route) => expect(dashboardRoute(path)).toBe(route))
