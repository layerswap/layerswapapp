import axios, { AxiosInstance, Method } from "axios";
import { ApiResponse, EmptyApiResponse } from "@/models/ApiResponse";
import AppSettings from "./AppSettings";
import { InitializeUnauthInstance } from "./axiosInterceptor"
import { AuthRefreshFailedError } from "./Errors/AuthRefreshFailedError";
import { NetworkWithTokens } from "@/models/Network";

type RouteParams = {
    source_network: string
    source_token: string
    destination_network: string
    destination_token: string
}

export default class LayerSwapApiClient {
    static apiBaseEndpoint?: string = AppSettings.LayerswapApiUri;
    static apiKey?: string = process.env.NEXT_PUBLIC_API_KEY;
    static apiVersion: string = AppSettings.ApiVersion;

    _unauthInterceptor: AxiosInstance
    constructor() {
        this._unauthInterceptor = InitializeUnauthInstance(LayerSwapApiClient.apiBaseEndpoint)
    }

    fetcher = (url: string) => this.UnauthenticatedRequest<ApiResponse<any>>("GET", url)

    async GetRoutesAsync(direction: 'sources' | 'destinations'): Promise<ApiResponse<NetworkWithTokens[]>> {
        return await this.UnauthenticatedRequest<ApiResponse<NetworkWithTokens[]>>("GET", `/${direction}?include_unmatched=true&include_swaps=true&include_unavailable=true`)
    }

    async GetLSNetworksAsync(): Promise<ApiResponse<NetworkWithTokens[]>> {
        return await this.UnauthenticatedRequest<ApiResponse<NetworkWithTokens[]>>("GET", `/networks`);
    }

    async GetQuoteAsync(route: RouteParams, amount: string): Promise<ApiResponse<{ quote: { total_fee_in_usd: number, avg_completion_time: string } }>> {
        return await this.UnauthenticatedRequest("GET", `/quote?${new URLSearchParams({ ...route, amount })}`)
    }

    async GetLimitsAsync(route: RouteParams): Promise<ApiResponse<{ min_amount_in_usd: number }>> {
        return await this.UnauthenticatedRequest("GET", `/limits?${new URLSearchParams(route)}`)
    }

    // async GetSourceRoutesAsync(): Promise<ApiResponse<{
    //     network: string;
    //     asset: string;
    // }[]>> {
    //     return await axios.get(`${LayerSwapApiClient.apiBaseEndpoint}/api/routes/sources?version=${LayerSwapApiClient.apiVersion}`).then(res => res.data);
    // }

    // async GetDestinationRoutesAsync(): Promise<ApiResponse<{
    //     network: string;
    //     asset: string;
    // }[]>> {
    //     return await axios.get(`${LayerSwapApiClient.apiBaseEndpoint}/api/routes/destinations?version=${LayerSwapApiClient.apiVersion}`).then(res => res.data);
    // }

    async GetNetworkBalances({ network, address, assets }: { network: string, address: string, assets: string[] }): Promise<ApiResponse<Balances>> {
        return await axios.post(`${LayerSwapApiClient.apiBaseEndpoint}/api/networks/${network}/balances?address=${address}&version=${LayerSwapApiClient.apiVersion}`, { assets: assets }).then(res => res.data);
    }

    private async UnauthenticatedRequest<T extends EmptyApiResponse>(method: Method, endpoint: string, data?: any, header?: {}): Promise<T> {
        let uri = LayerSwapApiClient.apiBaseEndpoint + "/api/v2" + endpoint;
        return await this._unauthInterceptor(uri, { method: method, data: data, headers: { 'Access-Control-Allow-Origin': '*', ...(header ? header : {}) } })
            .then(res => {
                return res?.data;
            })
            .catch(async reason => {
                if (reason instanceof AuthRefreshFailedError) {
                    return Promise.resolve(new EmptyApiResponse());
                }
                else {
                    return Promise.reject(reason);
                }
            });
    }

}

export type Balances = {
    [asset: string]: {
        amount_in_wei: string,
        amount: number,
        decimals: number
    }
}