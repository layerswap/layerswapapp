import type { ApiResponse } from "@layerswap/widget-types";
import { LAYERSWAP_API_KEYS, LAYERSWAP_API_URL } from "@layerswap/utils";

const apiKey = process.env.NEXT_PUBLIC_API_KEY?.trim() || LAYERSWAP_API_KEYS.mainnet;
const useTestnet = apiKey === LAYERSWAP_API_KEYS.testnet
    || (apiKey !== LAYERSWAP_API_KEYS.mainnet && process.env.NEXT_PUBLIC_API_VERSION === "sandbox");
// The explorer endpoint uses version=sandbox to return testnet records.
export const explorerVersion = useTestnet ? "sandbox" : "prod";

export class ApiClientError extends Error {
    public readonly response: { status: number; data: unknown };

    constructor(status: number, data: unknown,) {
        const message = (data as ApiResponse<unknown>)?.error?.message;
        super(typeof message === "string" && message ? message : `Layerswap API request failed with status ${status}`);
        this.name = "ApiClientError";
        this.response = { status, data };
    }
}

async function fetcher<T>(path: string): Promise<ApiResponse<T>> {
    const response = await fetch(`${LAYERSWAP_API_URL}/api/v2${path}`, { headers: { "X-LS-APIKEY": apiKey }, });
    const data: unknown = await response.json().catch(() => undefined);

    if (!response.ok)
        throw new ApiClientError(response.status, data);

    return data as ApiResponse<T>;
}

export const apiClient = { fetcher };
