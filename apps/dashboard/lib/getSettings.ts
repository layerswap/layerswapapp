import { clearSession, sessionToken, dashboardApi } from "./server/dashboardSession"
import { OrganizationWithApps } from "@/models/LayerswapDashboardSettings";
import { App, Organization } from "../lib/layerSwapApiClient";
import { ApiResponse } from "@/models/ApiResponse";
import { GetServerSidePropsContext } from "next";

export async function getServerSideProps(context: GetServerSidePropsContext) {

    // Authenticated settings must reflect mutations on the next navigation.
    context.res.setHeader(
        'Cache-Control',
        'private, no-store, max-age=0, must-revalidate'
    );
    const token = sessionToken(context.req.cookies)
    const uri = dashboardApi()
    if (!token) return {
        props: {}
    }

    const fetchOrganziations = async () => {
        const res = await fetch(`${uri}/api/organizations`, { method: 'GET', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'Authorization': `Bearer ${token}` } })
        if (res.status === 401) {
            clearSession(context.res)
            return
        }
        const jsonResponse: ApiResponse<Organization[]> = await res.json()
        return jsonResponse
    }

    const organizationsData: ApiResponse<Organization[]> | undefined = await fetchOrganziations()

    let orgs: OrganizationWithApps[] = []

    if (!organizationsData) return {
        props: {}
    }

    if (organizationsData?.data) {

        for (let i = 0; i < organizationsData.data.length; i++) {
            const o = organizationsData.data[i]

            const apps: ApiResponse<App[]> = await (await fetch(`${uri}/api/organizations/${o.id}/apps`, { method: 'GET', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'Authorization': `Bearer ${token}` } })).json()

            if (apps) {
                const organization: OrganizationWithApps = {
                    ...o,
                    apps: apps.data
                }

                orgs = [
                    ...orgs,
                    organization
                ]
            }
        }

    }


    const settings = {
        organizations: orgs,
    }

    return {
        props: { settings }
    }
}
