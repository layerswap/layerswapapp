import { ApiResponse, EmptyApiResponse } from "@/models/ApiResponse";
import { AxiosInstance, Method } from "axios";
import InitializeInstance from "./axiosInterceptor";

import { SessionExpiredError } from "./Errors/SessionExpiredError";
import { describeEndpoint, trackRequest } from "./telemetry";

// The backend route already cleared the session cookie with its 401, so only the page has to move.
// Every expired request navigates to the same URL, so a page's parallel requests end up in one sign-in.
function redirectToSignIn(): boolean {
    if (typeof window === "undefined") return false
    const base = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""
    window.location.assign(`${base}/auth?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`)
    return true
}

export default class LayerSwapApiClient {
    _authInterceptor: AxiosInstance;
    constructor() {
        this._authInterceptor = InitializeInstance();
    }

    fetcher = (url: string) => this.AuthenticatedRequest<ApiResponse<any>>("GET", url)

    async GetTrackedAddressesAsync(): Promise<ApiResponse<TrackedAddress[]>> {
        return this.AuthenticatedRequest("GET", "/tracked-addresses");
    }

    async GetPendingFeesAsync(addresses: string[]): Promise<Record<string, string>> {
        const query = new URLSearchParams(addresses.map(address => ["address", address]));
        return this.AuthenticatedRequest("GET", `/integrator-fees/pending?${query}`);
    }

    async GetClaimedFeesAsync(addresses: string[]): Promise<ClaimedFees> {
        const query = new URLSearchParams(addresses.map(address => ["address", address]));
        return this.AuthenticatedRequest("GET", `/integrator-fees/claimed?${query}`);
    }

    async SaveTrackedAddressAsync(input: TrackedAddressInput, id?: string): Promise<ApiResponse<TrackedAddress>> {
        return this.AuthenticatedRequest(id ? "PUT" : "POST", "/tracked-addresses" + (id ? "/" + id : ""), input);
    }

    async DeleteTrackedAddressAsync(id: string): Promise<EmptyApiResponse> {
        return this.AuthenticatedRequest("DELETE", "/tracked-addresses/" + id);
    }

    async GetOrganizationsAsync(): Promise<ApiResponse<Organization[]>> {
        return await this.AuthenticatedRequest<ApiResponse<Organization[]>>("GET", `/organizations`);
    }

    async GetAppsAsync(organization_id: string): Promise<ApiResponse<App[]>> {
        return await this.AuthenticatedRequest<ApiResponse<App[]>>("GET", `/organizations/${organization_id}/apps`);
    }

    async CreateOrganizationAsync(params: CreateOrganization): Promise<ApiResponse<Organization>> {
        return await this.AuthenticatedRequest<ApiResponse<Organization>>("POST", `/organizations`, params);
    }

    async SetDefaultOrganizationAsync(params: Organization): Promise<EmptyApiResponse> {
        return await this.AuthenticatedRequest<EmptyApiResponse>("PUT", `/organizations/${params.id}/set_default`);
    }

    async UpdateOrganizationNameAsync(params: Organization): Promise<EmptyApiResponse> {
        return await this.AuthenticatedRequest<EmptyApiResponse>("PUT", `/organizations/${params.id}`, params);
    }

    async CreateAppAsync(params: CreateApp, organization_id: number): Promise<ApiResponse<App>> {
        return await this.AuthenticatedRequest<ApiResponse<App>>("POST", `/organizations/${organization_id}/apps`, params);
    }

    async UpdateAppNameAsync(params: CreateApp, organization_id: number, app_id: number): Promise<ApiResponse<App>> {
        return await this.AuthenticatedRequest<ApiResponse<App>>("PUT", `/organizations/${organization_id}/apps/${app_id}`, params);
    }

    async DeleteAppAsync(organization_id: number, app_id: number): Promise<ApiResponse<EmptyApiResponse>> {
        return await this.AuthenticatedRequest<ApiResponse<EmptyApiResponse>>("DELETE", `/organizations/${organization_id}/apps/${app_id}`);
    }

    async CreateWebhookAsync(params: { url: string }, organization_id: number, app_id: number): Promise<ApiResponse<Webhook>> {
        return await this.AuthenticatedRequest<ApiResponse<Webhook>>("POST", `/organizations/${organization_id}/app/${app_id}/webhooks`, params);
    }

    async UpdateWebhookAsync(webhook_id: string, organization_id: number, app_id: number, params: { url: string }): Promise<EmptyApiResponse> {
        return await this.AuthenticatedRequest<EmptyApiResponse>("PUT", `/organizations/${organization_id}/app/${app_id}/webhooks/${webhook_id}`, params);
    }

    async DeleteWebhookAsync(webhook_id: string, organization_id: number, app_id: number): Promise<EmptyApiResponse> {
        return await this.AuthenticatedRequest<EmptyApiResponse>("DELETE", `/organizations/${organization_id}/app/${app_id}/webhooks/${webhook_id}`);
    }

    async InviteMemberAsync(organization_id: number, params: { email: string }): Promise<EmptyApiResponse> {
        return await this.AuthenticatedRequest<EmptyApiResponse>("POST", `/organizations/${organization_id}/users`, params);
    }

    async DeleteMemberAsync(organization_id: number, user_id: number): Promise<EmptyApiResponse> {
        return await this.AuthenticatedRequest<EmptyApiResponse>("DELETE", `/organizations/${organization_id}/users/${user_id}`);
    }

    async UpdateOrganizationLogo(organization_id: number, formData: FormData): Promise<ApiResponse<any>> {
        return await this.AuthenticatedRequest<ApiResponse<any>>('PUT', `/organizations/${organization_id}/upload_logo`, formData, { "Content-Type": "multipart/form-data" })
    }

    async UpdateAppLogo(organization_id: number, app_id: number, formData: FormData): Promise<ApiResponse<any>> {
        return await this.AuthenticatedRequest<ApiResponse<any>>('PUT', `/organizations/${organization_id}/apps/${app_id}/upload_logo`, formData, { "Content-Type": "multipart/form-data" })
    }

    private async AuthenticatedRequest<T>(method: Method, endpoint: string, data?: unknown, header?: Record<string, string>): Promise<T> {
        let uri = (process.env.NEXT_PUBLIC_APP_BASE_PATH || "") + "/api/backend" + endpoint;
        const { operation, ...ids } = describeEndpoint(method, endpoint);
        return await trackRequest<T>(operation, ids, () =>
            this._authInterceptor(uri, { method: method, data: data, headers: { ...(header ? header : {}) } }).then(res => res?.data))
            .catch(reason => {
                // Left pending while the browser leaves, so callers do not show errors for a sign-in redirect.
                if (reason instanceof SessionExpiredError && redirectToSignIn()) return new Promise<T>(() => { });
                return Promise.reject(reason);
            });
    }

}


export const TRACKED_ADDRESS_LIMIT = 20

export type TrackedAddress = {
    id: string
    address: string
    label: string | null
}

export type TrackedAddressInput = Omit<TrackedAddress, "id">

export type ClaimedFeeTransaction<TAmount = number> = {
    date: string
    txId: string
    amount: TAmount
    address: string
}

export type ClaimedFees = {
    claimed: number
    claim_txns: ClaimedFeeTransaction[]
}

export type CreateOrganization = {
    name: string
}

export type Organization = {
    name: string
    id: number
    is_default: boolean
    logo_url: string
    telegram_group_invite_hash?: string | null
}

export interface BaseApp {
    id: number,
    display_name: string,
    is_wallet: boolean,
    logo: string
    is_testnet: boolean
}

export interface App extends BaseApp {
    client_id: string,
    api_key: string,
    sandbox_api_key: string
}

export type CreateApp = {
    display_name: string,
    is_wallet: boolean,
    is_testnet?: boolean
}


export type TotalSwaps = {
    total_volume: number,
    total_count: number
}

export type HasSwaps = {
    has_swaps: boolean
}

export type Statistics = {
    label: string,
    total_count: number,
    total_volume: number
}

export type Webhook = {
    url: string,
    id: string,
    secret: string
}

export type Member = {
    email: string,
    user_id: number,
    is_admin: boolean,
    is_default: boolean
}

// Singleton instance — prefer this over `new LayerSwapApiClient()` to avoid
// creating fresh axios instances (and re-attaching interceptors) on every render.
export const apiClient = new LayerSwapApiClient();
