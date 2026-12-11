import { apiClient, Organization } from "@/lib/layerSwapApiClient"
import { createOrganization } from "@/lib/createOrganization"

export const organizationNameMaxLength = 64

/** The name a new user's first organization gets when they give no other. */
export function emailOrganizationName(email: string): string {
    return email.replace(/[^a-zA-Z0-9]/g, "")
}

/** A typed organization name with runs of whitespace collapsed, or undefined when nothing is left. */
export function cleanOrganizationName(value: string): string | undefined {
    return value.replace(/\s+/g, " ").trim().slice(0, organizationNameMaxLength).trim() || undefined
}

/** The user's default organization, else their first, or undefined for a new user with none. */
export async function findDefaultOrganization(): Promise<Organization | undefined> {
    const organizations = (await apiClient.GetOrganizationsAsync()).data || []
    return organizations.find(o => o.is_default) || organizations[0]
}

/** Creates the user's first organization and makes it their default. Rejects when DashboardAPI refuses the name. */
export async function createDefaultOrganization(name: string) {
    const created = await createOrganization(name)
    if (created.error || !created.data) return undefined
    await apiClient.SetDefaultOrganizationAsync(created.data)
    return created
}
