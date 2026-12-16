import type { ApiResponse } from "@layerswap/widget-types";
import { LAYERSWAP_API_URL } from "@layerswap/utils";
import { ANALYTICS_PERIODS } from "../models/Analytics";
import { apiKey, explorerVersion } from "./apiVersion";
import { queryType, telemetry } from "./telemetry";

export { explorerVersion };

export function buildSearchPath(searchParam: string, page: number): string {
    // The route value is already decoded. Keep query delimiters inside the search segment.
    const search = encodeURIComponent(searchParam);
    return `/explorer/${search}?version=${explorerVersion}&page=${page}&statuses=Completed&statuses=PendingWithdrawal&statuses=PendingRefund&statuses=Refunded`;
}

export class ApiClientError extends Error {
    public readonly response: { status: number; data: unknown };

    constructor(status: number, data: unknown,) {
        const message = (data as ApiResponse<unknown>)?.error?.message;
        super(typeof message === "string" && message ? message : `Layerswap API request failed with status ${status}`);
        this.name = "ApiClientError";
        this.response = { status, data };
    }
}

const reportedSearches = new Set<string>();

/**
 * SWR repeats a search that has no result yet, so report each outcome once per page load.
 * `first_outcome` marks the one the dashboard counts. Repeating a search later is not counted again.
 */
function startSearch(path: string, url: URL) {
    const pages = url.searchParams.getAll("page");
    const page = pages.length === 1 && /^[1-9]\d*$/.test(pages[0]) ? pages[0] : undefined;
    const finish = telemetry.startOperation("swap_search", {
        query_type: queryType(url.pathname.split("/").at(-1)),
        page,
    });
    return (...[outcome, extra]: Parameters<typeof finish>) => {
        const key = `${outcome} ${path}`;
        if (reportedSearches.has(key)) return;
        const first_outcome = !reportedSearches.has(path);
        reportedSearches.add(key).add(path);
        finish(outcome, { ...extra, first_outcome });
    };
}

function startRequest(path: string) {
    const url = new URL(path, LAYERSWAP_API_URL);
    if (url.pathname === "/explorer") return telemetry.startOperation("recent_swaps");
    if (url.pathname === "/explorer/analytics") {
        const period = url.searchParams.get("period");
        return telemetry.startOperation("analytics", {
            period: ANALYTICS_PERIODS.find(value => value === period),
        });
    }
    return startSearch(path, url);
}

async function fetcher<T>(path: string): Promise<ApiResponse<T>> {
    const finish = startRequest(path);
    try {
        const result = await request<T>(path);
        const count = Array.isArray(result?.data) ? result.data.length : undefined;
        finish(count === 0 ? "empty" : "succeeded", { http_status: 200, result_count: count });
        return result;
    }
    catch (error) {
        const status = error instanceof ApiClientError ? error.response.status : undefined;
        // The API answers a search without matches with an error.
        const empty = error instanceof ApiClientError && error.message.toLowerCase() === "no swaps found";
        finish(empty ? "empty" : "failed", { http_status: status, reason_code: empty ? undefined : status ? "http_error" : "network_error" });
        throw error;
    }
}

async function request<T>(path: string): Promise<ApiResponse<T>> {
    const response = await fetch(`${LAYERSWAP_API_URL}/api/v2${path}`, { headers: { "X-LS-APIKEY": apiKey }, });
    const data: unknown = await response.json().catch(() => undefined);

    if (!response.ok)
        throw new ApiClientError(response.status, data);

    return data as ApiResponse<T>;
}

export const apiClient = { fetcher };
