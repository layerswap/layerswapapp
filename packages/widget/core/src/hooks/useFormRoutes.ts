'use client'
import useSWR from "swr";
import { useEffect, useMemo, useState } from "react";
import type { ApiResponse } from "@layerswap/widget-types";
import { NetworkRoute, Token } from "@layerswap/widget-types";
import { useInitialSettings, useSettingsState } from "../context/settings";
import { NetworkElement, RowElement, NetworkTokenElement, TitleElement, GroupedTokenElement, TokenSceletonElement } from "../Models/Route";
import { useResolvedWithdrawalBalances, useWithdrawalBalancesInit } from "./useAllWithdrawalBalances";
import { NetworkBalance } from "@layerswap/widget-types";
import { resolveExchangesURLForSelectedToken, resolveNetworkRoutesURL } from "../helpers/routes";
import LayerSwapApiClient from "@/lib/apiClients/layerSwapApiClient";
import { Exchange } from "@/Models/Exchange";
import useExchangeNetworks from "./useExchangeNetworks";
import useWallet from "./useWallet";
import { filterSourceNetworks } from "../helpers/filterSourceNetworks";
import { RoutesHistory, useRecentNetworksStore } from "@/stores/recentRoutesStore";
import { useRouteTokenSwitchStore } from "@/stores/routeTokenSwitchStore";
import { SwapDirection, SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import { getTotalBalanceInUSD } from "../helpers/balanceHelper";
import { SortingOption, useRouteSortingStore } from "@/stores/routeSortingStore";
import { extractTokenElementsAsSuggested, getTokenBalanceAmount, selectTop, sortSuggestedTokenElements } from "../helpers/routeUtils";
import { isExtendedSourceNetwork, mergeExtendedSourceRoutes } from "@/lib/extendedRoutes/registry";
import { useHydrateSwapRouteHistory, useSwapRouteRecency, type SwapRouteRecency } from "@/stores/swapRouteHistoryStore";

type Props = {
    direction: SwapDirection;
    values: SwapFormValues;
};

export default function useFormRoutes({ direction, values }: Props) {
    useWithdrawalBalancesInit();
    useHydrateSwapRouteHistory();
    const { routes, isLoading: routesLoading } = useRoutes({ direction, values });
    const { exchangesRoutes, isLoading: exchangesRoutesLoading } = useExchangeRoutes({ direction, values })
    const { networks: withdrawalNetworks, isLoading: exchangeSourceNetworksLoading } = useExchangeNetworks({
        fromExchange: values.fromExchange?.name,
        to: values.to?.name,
        toAsset: values.toAsset?.symbol
    });
    const { lockFrom, from, lockTo, to, lockFromAsset, fromAsset, lockToAsset, toAsset } = useInitialSettings()
    // Apply query-based filtering
    const filteredRoutes = useMemo(() => {
        let filtered = filterRoutesByQuery(routes, direction, { lockFrom, from, lockTo, to, lockFromAsset, fromAsset, lockToAsset, toAsset });
        // In exchange flow (deposit_address), only show source networks that support deposit_address
        if (direction === 'from' && values.depositMethod === 'deposit_address') {
            filtered = filtered.filter(r => r.deposit_methods?.includes('deposit_address'));
        }
        return filtered;
    }, [routes, direction, lockFrom, from, lockTo, to, lockFromAsset, fromAsset, lockToAsset, toAsset, values.depositMethod]);

    const exchanges = useMemo(() => {
        return groupExchanges(exchangesRoutes, undefined, direction, { lockFrom, from, lockTo, to });
    }, [exchangesRoutes, direction, lockFrom, from, lockTo, to]);


    const selectedRoute = useMemo(() => resolveSelectedRoute(values, direction), [values, direction]);
    const selectedToken = useMemo(() => resolveSelectedToken(values, direction), [values, direction]);

    return useMemo(() => ({
        allRoutes: filteredRoutes,
        isLoading: routesLoading,
        exchanges,
        exchangesRoutesLoading,
        exchangeNetworks: withdrawalNetworks,
        exchangeSourceNetworksLoading,
        selectedRoute,
        selectedToken,
    }), [
        filteredRoutes,
        routesLoading,
        exchanges,
        exchangesRoutesLoading,
        withdrawalNetworks,
        exchangeSourceNetworksLoading,
        selectedRoute,
        selectedToken
    ]);
}

type RouteElementsProps = {
    routes: NetworkRoute[];
    direction: SwapDirection;
    oppositeNetwork?: string;
    search?: string;
    suggestionsLimit?: number;
};

export function useRouteElements({ routes, direction, oppositeNetwork, search, suggestionsLimit = 4 }: RouteElementsProps): RowElement[] {
    const groupByToken = useRouteTokenSwitchStore((s) => s.showTokens)
    const sortingOption = useRouteSortingStore((s) => s.sortingOption)
    const { balances, partialPublished, isLoading } = useResolvedWithdrawalBalances();
    const routesHistory = useRecentNetworksStore(state => state.recentRoutes)
    const swapRecency = useSwapRouteRecency()
    const loadingSuggestions = !partialPublished && isLoading && direction === "from"

    return useMemo(() =>
        groupRoutes({
            routes,
            direction,
            balances,
            groupBy: groupByToken ? "token" : "network",
            recents: routesHistory,
            swapRecency,
            balancesLoaded: loadingSuggestions,
            search,
            suggestionsLimit,
            sortingOption,
            oppositeNetwork
        }),
        [routes, balances, direction, search, groupByToken, routesHistory, swapRecency, loadingSuggestions, suggestionsLimit, sortingOption, oppositeNetwork]);
}

function useRoutesData<T extends object>(url: string | null, defaultData: T[], fetcher: (url: string) => Promise<ApiResponse<T[]>>) {
    const { data, isLoading } = useSWR<ApiResponse<T[]>>(url, fetcher, {
        keepPreviousData: true,
        dedupingInterval: 10000,
    });

    const [routes, setRoutes] = useState<T[]>(defaultData);

    useEffect(() => {
        if (!url) setRoutes(defaultData);
        else if (!isLoading && data?.data) setRoutes(data.data);
    }, [url, defaultData, isLoading, data]);

    return { routes: url ? routes : defaultData, isLoading };
}

// ---------- Query-based Filtering ----------

type QueryFilterParams = {
    lockFrom?: boolean;
    from?: string;
    lockTo?: boolean;
    to?: string;
    lockFromAsset?: boolean;
    fromAsset?: string;
    lockToAsset?: boolean;
    toAsset?: string;
};

function filterRoutesByQuery(
    routes: NetworkRoute[],
    direction: SwapDirection,
    queryParams: QueryFilterParams
): NetworkRoute[] {
    const { lockFrom, from, lockTo, to, lockFromAsset, fromAsset, lockToAsset, toAsset } = queryParams;

    const hasNetworkLock = direction === 'from' ? !!lockFrom : !!lockTo;
    const hasAssetLock = direction === 'from' ? !!lockFromAsset : !!lockToAsset;

    if (!hasNetworkLock && !hasAssetLock) return routes;

    // Resolve locked network (case-insensitive) and asset symbol (case-sensitive as before)
    const lockedNetworkName = direction === 'from'
        ? (lockFrom && from ? normalize(from) : undefined)
        : (lockTo && to ? normalize(to) : undefined);

    const lockedAssetSymbol = direction === 'from'
        ? (lockFromAsset ? fromAsset : undefined)
        : (lockToAsset ? toAsset : undefined);


    if (lockedNetworkName) {
        const filteredRoutes = routes.filter(r => normalize(r.name) === lockedNetworkName);
        if (lockedAssetSymbol) {
            return filteredRoutes
                .map(route => {
                    const filteredTokens = route.tokens?.filter(t => t.symbol === lockedAssetSymbol) || [];
                    return filteredTokens.length > 0 ? { ...route, tokens: filteredTokens } : null;
                })
                .filter((r): r is NetworkRoute => r !== null);
        }
        return filteredRoutes;
    }

    return routes;
}

function useRoutes({ direction, values }: Props) {
    const { sourceRoutes, destinationRoutes, networks, extendedRouteFlags } = useSettingsState();
    const { providers } = useWallet();
    const apiClient = new LayerSwapApiClient();
    const url = useMemo(() => resolveNetworkRoutesURL(direction, values, undefined, sourceRoutes, destinationRoutes), [direction, values, sourceRoutes, destinationRoutes]);
    const settingsRoutes = useMemo(() => {
        if (direction === 'to') return destinationRoutes;
        const available = filterSourceNetworks(sourceRoutes, providers);
        return available.all ? sourceRoutes : sourceRoutes.filter(r => available.networks.includes(r.type));
    }, [direction, sourceRoutes, destinationRoutes, providers]);
    const { routes, isLoading } = useRoutesData<NetworkRoute>(url, settingsRoutes, apiClient.fetcher);

    // Only the opposite side's selection matters per branch; keep the other side's
    // deps inert so selection changes don't needlessly invalidate the memo.
    const fromName = direction === 'to' ? values.from?.name : undefined;
    const toName = direction === 'from' ? values.to?.name : undefined;
    const toSymbol = direction === 'from' ? values.toAsset?.symbol : undefined;
    const finalRoutes = useMemo(() => {
        // Re-add extended sources after SWR revalidation (the backend list lacks them).
        if (direction === 'from') return mergeExtendedSourceRoutes(routes, networks, toName, toSymbol, extendedRouteFlags);
        // An extended source is a real backend destination too — exclude it from the
        // destination list when it's the selected source so it can't route to itself.
        return isExtendedSourceNetwork(fromName) ? routes.filter(r => r.name !== fromName) : routes;
    }, [routes, direction, networks, fromName, toName, toSymbol, extendedRouteFlags]);
    return { routes: finalRoutes, isLoading };
}

// ---------- Token Helpers ----------

function resolveTokenUSDBalance(route: NetworkRoute, token: Token, balances: Record<string, NetworkBalance>): number {
    const amount = getTokenBalanceAmount(balances, route.name, token.symbol);
    return amount > 0 ? amount * token.price_in_usd : 0;
}

// ---------- Sorting Functions ----------

const BALANCE_EPSILON = 0.001; // sub-cent threshold for floating-point comparison

function directionKeys(direction: SwapDirection) {
    return {
        historyKey: direction === 'from' ? 'sourceRoutes' : 'destinationRoutes',
        rankKey: direction === 'from' ? 'source_rank' : 'destination_rank',
    } as const;
}

function sortRoutesByMostUsed(
    routes: NetworkRoute[],
    routesHistory: RoutesHistory,
    direction: SwapDirection
): NetworkRoute[] {
    const { historyKey } = directionKeys(direction);
    const history = routesHistory[historyKey] || {};

    const usageMap = new Map<string, number>();
    for (const route of routes) {
        usageMap.set(route.name, Object.values(history[route.name] || {}).reduce((sum, count) => sum + count, 0));
    }

    return [...routes].sort((a, b) => {
        const aUsage = usageMap.get(a.name) || 0;
        const bUsage = usageMap.get(b.name) || 0;

        if (bUsage !== aUsage) {
            return bUsage - aUsage;
        }
        return a.display_name.localeCompare(b.display_name);
    });
}

function sortRoutesByTrending(
    routes: NetworkRoute[],
    direction: SwapDirection
): NetworkRoute[] {
    const { rankKey } = directionKeys(direction);
    return [...routes].sort((a, b) => {
        const aRank = a[rankKey] || 999999;
        const bRank = b[rankKey] || 999999;

        if (aRank !== bRank) {
            return aRank - bRank;
        }
        return a.display_name.localeCompare(b.display_name);
    });
}

function sortRoutesAlphabetically(
    routes: NetworkRoute[],
    ascending: boolean = true
): NetworkRoute[] {
    return [...routes].sort((a, b) => {
        const comparison = a.display_name.localeCompare(b.display_name);
        return ascending ? comparison : -comparison;
    });
}

function sortRoutes(
    routes: NetworkRoute[],
    sortingOption: SortingOption,
    direction: SwapDirection,
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory
): NetworkRoute[] {
    switch (sortingOption) {
        case 'relevance':
            return sortRoutesByRelevance(routes, balances, routesHistory, direction);
        case 'most_used':
            return sortRoutesByMostUsed(routes, routesHistory, direction);
        case 'trending':
            return sortRoutesByTrending(routes, direction);
        case 'alphabetical_asc':
            return sortRoutesAlphabetically(routes, true);
        case 'alphabetical_desc':
            return sortRoutesAlphabetically(routes, false);
        default:
            return routes;
    }
}

function sortTokensByMostUsed(
    tokens: Token[],
    route: NetworkRoute,
    routesHistory: RoutesHistory,
    direction: SwapDirection
): Token[] {
    const { historyKey } = directionKeys(direction);
    const routeHistory = routesHistory[historyKey]?.[route.name] || {};

    return [...tokens].sort((a, b) => {
        const aUsage = routeHistory[a.symbol] || 0;
        const bUsage = routeHistory[b.symbol] || 0;

        if (bUsage !== aUsage) {
            return bUsage - aUsage;
        }
        return a.asset.localeCompare(b.asset);
    });
}

function sortTokensByTrending(
    tokens: Token[],
    direction: SwapDirection
): Token[] {
    const { rankKey } = directionKeys(direction);
    return [...tokens].sort((a, b) => {
        const aRank = a[rankKey] || 999999;
        const bRank = b[rankKey] || 999999;

        if (aRank !== bRank) {
            return aRank - bRank;
        }
        return a.asset.localeCompare(b.asset);
    });
}

function sortTokensAlphabetically(
    tokens: Token[],
    ascending: boolean = true
): Token[] {
    return [...tokens].sort((a, b) => {
        const comparison = a.asset.localeCompare(b.asset);
        return ascending ? comparison : -comparison;
    });
}

function sortTokens(
    tokens: Token[],
    route: NetworkRoute,
    sortingOption: SortingOption,
    direction: SwapDirection,
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory
): Token[] {
    switch (sortingOption) {
        case 'relevance':
            return sortTokensByRelevance(tokens, route, balances, routesHistory, direction);
        case 'most_used':
            return sortTokensByMostUsed(tokens, route, routesHistory, direction);
        case 'trending':
            return sortTokensByTrending(tokens, direction);
        case 'alphabetical_asc':
            return sortTokensAlphabetically(tokens, true);
        case 'alphabetical_desc':
            return sortTokensAlphabetically(tokens, false);
        default:
            return tokens;
    }
}

function sortGroupedTokens(
    tokenElements: GroupedTokenElement[],
    sortingOption: SortingOption,
    direction: SwapDirection,
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory
): GroupedTokenElement[] {
    // Sort items within each group
    const groupsWithSortedItems = tokenElements.map(group => {
        const sortedItems = sortGroupedTokenItems(group.items, sortingOption, direction, balances, routesHistory);
        const totalUSD = balances
            ? sortedItems.reduce((sum, item) => sum + resolveTokenUSDBalance(item.route.route, item.route.token, balances), 0)
            : 0;
        return { ...group, items: sortedItems, totalUSD };
    });

    // Sort groups themselves
    switch (sortingOption) {
        case 'relevance':
            return sortGroupedTokensByRelevance(groupsWithSortedItems, balances, routesHistory, direction);
        case 'most_used': {
            const { historyKey } = directionKeys(direction);
            const history = routesHistory[historyKey] || {};
            const historyValues = Object.values(history);
            const symbolUsageMap = new Map<string, number>();
            for (const g of groupsWithSortedItems) {
                symbolUsageMap.set(g.symbol, historyValues.reduce((sum, routes) => sum + (routes[g.symbol] || 0), 0));
            }
            return groupsWithSortedItems.sort((a, b) => {
                const aUsage = symbolUsageMap.get(a.symbol) || 0;
                const bUsage = symbolUsageMap.get(b.symbol) || 0;
                return bUsage - aUsage || a.asset.localeCompare(b.asset);
            });
        }
        case 'trending': {
            const { rankKey } = directionKeys(direction);
            const withMinRank = groupsWithSortedItems.map(g => ({
                ...g,
                minRank: g.items.reduce((min, i) => Math.min(min, i.route.token[rankKey] || 999999), 999999),
            }));
            return withMinRank.sort((a, b) => a.minRank - b.minRank || a.asset.localeCompare(b.asset));
        }
        case 'alphabetical_asc':
            return groupsWithSortedItems.sort((a, b) => a.asset.localeCompare(b.asset));
        case 'alphabetical_desc':
            return groupsWithSortedItems.sort((a, b) => b.asset.localeCompare(a.asset));
        default:
            return groupsWithSortedItems;
    }
}

function sortGroupedTokenItems(
    items: NetworkTokenElement[],
    sortingOption: SortingOption,
    direction: SwapDirection,
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory
): NetworkTokenElement[] {
    switch (sortingOption) {
        case 'relevance':
            return sortTokenItemsByRelevance(items, balances, routesHistory, direction);
        case 'most_used': {
            const { historyKey } = directionKeys(direction);
            return [...items].sort((a, b) => {
                const aUsage = routesHistory[historyKey]?.[a.route.route.name]?.[a.route.token.symbol] || 0;
                const bUsage = routesHistory[historyKey]?.[b.route.route.name]?.[b.route.token.symbol] || 0;
                return bUsage - aUsage || a.route.route.display_name.localeCompare(b.route.route.display_name);
            });
        }
        case 'trending': {
            const { rankKey } = directionKeys(direction);
            return [...items].sort((a, b) => {
                const aRank = a.route.token[rankKey] || 999999;
                const bRank = b.route.token[rankKey] || 999999;
                return aRank - bRank || a.route.route.display_name.localeCompare(b.route.route.display_name);
            });
        }
        case 'alphabetical_asc':
            return [...items].sort((a, b) => a.route.route.display_name.localeCompare(b.route.route.display_name));
        case 'alphabetical_desc':
            return [...items].sort((a, b) => b.route.route.display_name.localeCompare(a.route.route.display_name));
        default:
            return items;
    }
}

function sortRoutesByRelevance(
    routes: NetworkRoute[],
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory,
    direction: SwapDirection
): NetworkRoute[] {
    const { historyKey, rankKey } = directionKeys(direction);
    const history = routesHistory[historyKey] || {};

    const balanceMap = new Map<string, number>();
    if (direction === 'from' && balances) {
        for (const route of routes) {
            balanceMap.set(route.name, balances[route.name] ? getTotalBalanceInUSD(balances[route.name], route) || 0 : 0);
        }
    }

    const usageMap = new Map<string, number>();
    for (const route of routes) {
        usageMap.set(route.name, Object.values(history[route.name] || {}).reduce((sum, count) => sum + count, 0));
    }

    return [...routes].sort((a, b) => {
        if (direction === 'from' && balances) {
            const balanceDiff = (balanceMap.get(b.name) || 0) - (balanceMap.get(a.name) || 0);
            if (Math.abs(balanceDiff) > BALANCE_EPSILON) return balanceDiff;
        }

        const aUsage = usageMap.get(a.name) || 0;
        const bUsage = usageMap.get(b.name) || 0;
        if (aUsage !== bUsage) return bUsage - aUsage;

        const aRank = a[rankKey] || 999999;
        const bRank = b[rankKey] || 999999;
        if (aRank !== bRank) return aRank - bRank;

        return a.display_name.localeCompare(b.display_name);
    });
}

function sortTokensByRelevance(
    tokens: Token[],
    route: NetworkRoute,
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory,
    direction: SwapDirection
): Token[] {
    const { historyKey, rankKey } = directionKeys(direction);
    const routeHistory = routesHistory[historyKey]?.[route.name] || {};

    return [...tokens].sort((a, b) => {
        if (direction === 'from' && balances) {
            const aBalance = resolveTokenUSDBalance(route, a, balances);
            const bBalance = resolveTokenUSDBalance(route, b, balances);
            const balanceDiff = bBalance - aBalance;
            if (Math.abs(balanceDiff) > BALANCE_EPSILON) return balanceDiff;
        }

        const aUsage = routeHistory[a.symbol] || 0;
        const bUsage = routeHistory[b.symbol] || 0;
        if (aUsage !== bUsage) return bUsage - aUsage;

        const aRank = a[rankKey] || 999999;
        const bRank = b[rankKey] || 999999;
        if (aRank !== bRank) return aRank - bRank;

        return a.asset.localeCompare(b.asset);
    });
}

function sortGroupedTokensByRelevance(
    groups: (GroupedTokenElement & { totalUSD: number })[],
    _balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory,
    direction: SwapDirection
): GroupedTokenElement[] {
    const { historyKey, rankKey } = directionKeys(direction);
    const history = routesHistory[historyKey] || {};

    const withMinRank = [...groups].map(g => ({
        ...g,
        minRank: g.items.reduce((min, i) => Math.min(min, i.route.token[rankKey] || 999999), 999999),
    }));

    const historyValues = Object.values(history);
    const symbolUsageMap = new Map<string, number>();
    for (const g of withMinRank) {
        symbolUsageMap.set(g.symbol, historyValues.reduce((sum, routes) => sum + (routes[g.symbol] || 0), 0));
    }

    return withMinRank.sort((a, b) => {
        if (direction === 'from') {
            const usdDiff = b.totalUSD - a.totalUSD;
            if (Math.abs(usdDiff) > BALANCE_EPSILON) return usdDiff;
        }

        const aUsage = symbolUsageMap.get(a.symbol) || 0;
        const bUsage = symbolUsageMap.get(b.symbol) || 0;
        if (aUsage !== bUsage) return bUsage - aUsage;

        if (a.minRank !== b.minRank) return a.minRank - b.minRank;

        return a.asset.localeCompare(b.asset);
    });
}

function sortTokenItemsByRelevance(
    items: NetworkTokenElement[],
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory,
    direction: SwapDirection
): NetworkTokenElement[] {
    const { historyKey, rankKey } = directionKeys(direction);

    return [...items].sort((a, b) => {
        if (direction === 'from' && balances) {
            const aBalance = resolveTokenUSDBalance(a.route.route, a.route.token, balances);
            const bBalance = resolveTokenUSDBalance(b.route.route, b.route.token, balances);
            const balanceDiff = bBalance - aBalance;
            if (Math.abs(balanceDiff) > BALANCE_EPSILON) return balanceDiff;
        }

        const aUsage = routesHistory[historyKey]?.[a.route.route.name]?.[a.route.token.symbol] || 0;
        const bUsage = routesHistory[historyKey]?.[b.route.route.name]?.[b.route.token.symbol] || 0;
        if (aUsage !== bUsage) return bUsage - aUsage;

        const aRank = a.route.token[rankKey] || 999999;
        const bRank = b.route.token[rankKey] || 999999;
        if (aRank !== bRank) return aRank - bRank;

        return a.route.route.display_name.localeCompare(b.route.route.display_name);
    });
}

function resolveSearch(routes: NetworkRoute[], search: string, direction: SwapDirection, balances: Record<string, NetworkBalance> | null, routesHistory: RoutesHistory, swapRecency?: SwapRouteRecency): RowElement[] {
    const matchedNetworks = searchInNetworks(routes, search, direction, balances)
    const matchedTokens = searchInTokens(routes, search).sort(sortSuggestedTokenElements(direction, balances, routesHistory, swapRecency))
    return [
        ...(matchedNetworks.length ? [resolveTitle('Networks'), ...matchedNetworks] : []),
        ...(matchedTokens.length ? [resolveTitle('Tokens'), ...matchedTokens] : [])
    ];
}


const searchInNetworks = (routes: NetworkRoute[], search: string, direction: SwapDirection, balances: Record<string, NetworkBalance> | null): NetworkElement[] => {
    const lower = search.toLowerCase().trim();

    return routes.filter(r => {
        const internalNameMatch = r.name.toLowerCase().includes(lower);
        const displayNameMatch = r.display_name?.toLowerCase().includes(lower);
        return internalNameMatch || displayNameMatch;
    }).map(r => ({
        type: 'network',
        route: {
            ...r,
            tokens: (direction === "from" && balances)
                ? sortNetworkTokens(r, balances)
                : r.tokens
        }
    }));
}

const searchInTokens = (routes: NetworkRoute[], search: string): NetworkTokenElement[] => {
    const lower = search.toLowerCase().replace(/\s+/g, " ").trim();
    const [firstpart, secondpart] = lower.split(' ')

    return extractTokenElementsAsSuggested(routes).filter(e => {
        const { token, route } = e.route;

        const assetMatch = token.asset.toLowerCase().includes(lower);
        const symbolMatch = token.symbol.toLowerCase().includes(lower);
        const contractMatch = token.contract?.toLowerCase().includes(lower);
        const nameMatch = token.display_asset?.toLowerCase().includes(lower);

        const combo = (firstpart && secondpart) ? (
            (token.asset.toLowerCase().includes(firstpart) && route.name.toLowerCase().includes(secondpart))
            ||
            (token.asset.toLowerCase().includes(secondpart) && route.name.toLowerCase().includes(firstpart))
            ||
            (token.asset.toLowerCase().includes(firstpart) && route.display_name.toLowerCase().includes(secondpart))
            ||
            (token.asset.toLowerCase().includes(secondpart) && route.display_name.toLowerCase().includes(firstpart))
        ) : false

        return assetMatch || symbolMatch || contractMatch || nameMatch || combo;
    });
};
// ---------- Route Grouping ----------

export type GroupRoutesProps = {
    routes: NetworkRoute[];
    direction: SwapDirection;
    balances: Record<string, NetworkBalance> | null;
    groupBy: 'token' | 'network';
    recents: RoutesHistory;
    swapRecency?: SwapRouteRecency;
    balancesLoaded: boolean;
    search?: string;
    suggestionsLimit?: number;
    sortingOption?: SortingOption;
    /** When true, show suggestions even without wallet balances (e.g. deposit address flow) */
    skipBalanceGate?: boolean;
    /** When true, do not include the suggestions section at all */
    hideSuggestions?: boolean;
    /** Source network to prioritize in the destination picker when same-network swaps are available. */
    oppositeNetwork?: string;
}

export function groupRoutes(
    { routes, direction, balances, groupBy, recents, swapRecency, balancesLoaded, search, suggestionsLimit = 4, sortingOption = SortingOption.RELEVANCE, skipBalanceGate = false, hideSuggestions = false, oppositeNetwork }: GroupRoutesProps
): RowElement[] {

    if (search) {
        return resolveSearch(routes, search, direction, balances, recents, swapRecency)
    }

    // Suggestions always use relevance-based sorting (unchanged)
    const suggestedRoutes = hideSuggestions
        ? []
        : getSuggestedRoutes(routes, balances, recents, direction, balancesLoaded, suggestionsLimit, skipBalanceGate, swapRecency)

    // Source balances must keep their order; same-network pinning is only for destinations.
    const pinnedNetwork = direction === 'to' ? oppositeNetwork : undefined

    // Apply custom sorting ONLY to "All Networks/All Tokens" section
    if (groupBy === "token") {
        const groupedTokens = resolveTokenRoutes(routes, balances, direction, recents, sortingOption)
            .map(group => ({ ...group, items: moveToFront(group.items, i => isSameNetworkSwap(i.route.route.name, [i.route.token], pinnedNetwork)) }))
        return mergeGroups(suggestedRoutes, groupedTokens)
    }
    const groupedNetworks = moveToFront(
        resolveNetworkRoutes(routes, balances, direction, recents, sortingOption),
        n => isSameNetworkSwap(n.route.name, n.route.tokens, pinnedNetwork)
    )
    return mergeGroups(suggestedRoutes, groupedNetworks)
}

const isSameNetworkSwap = (networkName: string, tokens: Token[] | undefined, oppositeNetwork?: string) =>
    !!oppositeNetwork && networkName === oppositeNetwork && !!tokens?.some(t => t.status === 'active')

function moveToFront<T>(items: T[], predicate: (item: T) => boolean): T[] {
    const index = items.findIndex(predicate)
    if (index <= 0) return items
    return [items[index], ...items.slice(0, index), ...items.slice(index + 1)]
}

const mergeGroups = (suggestedRoutes: (NetworkTokenElement | TokenSceletonElement)[], allRoutes: GroupedTokenElement[] | NetworkElement[]) => {
    const allRoutesTitle = allRoutes.find(() => true)?.type === "grouped_token" ? 'All Tokens' : 'All Networks'
    return [
        ...(suggestedRoutes.length ? [resolveTitle('Suggestions'), ...suggestedRoutes] : []),
        resolveTitle(allRoutesTitle),
        ...allRoutes
    ]
}

const resolveNetworkRoutes = (
    routes: NetworkRoute[],
    balances: Record<string, NetworkBalance> | null,
    direction: SwapDirection,
    routesHistory: RoutesHistory,
    sortingOption: SortingOption = SortingOption.RELEVANCE
): NetworkElement[] => {
    // Sort routes based on selected option
    const sortedRoutes = sortRoutes(routes, sortingOption, direction, balances, routesHistory);

    return sortedRoutes.map(r => ({
        type: 'network',
        route: {
            ...r,
            tokens: sortTokens(r.tokens, r, sortingOption, direction, balances, routesHistory)
        }
    }));
}

const resolveTokenRoutes = (
    routes: NetworkRoute[],
    balances: Record<string, NetworkBalance> | null,
    direction: SwapDirection,
    routesHistory: RoutesHistory,
    sortingOption: SortingOption = SortingOption.RELEVANCE
): GroupedTokenElement[] => {
    const groupedRoutes = groupByTokens(routes);
    return sortGroupedTokens(groupedRoutes, sortingOption, direction, balances, routesHistory);
}

function filterExchangesByQuery(
    exchanges: Exchange[],
    direction: SwapDirection,
    queryParams: QueryFilterParams
): Exchange[] {
    const { lockFrom, from, lockTo, to } = queryParams;

    const hasNetworkLock = direction === 'from' ? !!lockFrom : !!lockTo;
    if (!hasNetworkLock) return exchanges;

    const lockedExchangeName = direction === 'from'
        ? (lockFrom && from ? normalize(from) : undefined)
        : (lockTo && to ? normalize(to) : undefined);

    if (lockedExchangeName) return exchanges.filter(e => normalize(e.name) === lockedExchangeName);

    return exchanges;
}

function groupExchanges(exchangesRoutes: (Exchange)[], search?: string, direction?: SwapDirection, queryParams?: QueryFilterParams): Exchange[] {
    let exchanges = exchangesRoutes.map((r): Exchange => ({ ...r }));

    // Apply query-based filtering if parameters are provided
    if (direction && queryParams) {
        exchanges = filterExchangesByQuery(exchanges, direction, queryParams);
    }

    if (search) {
        exchanges = exchanges.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));
    }

    return exchanges.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- Token Grouping ----------

function groupByTokens(routes: NetworkRoute[]): GroupedTokenElement[] {
    const tokenMap: Record<string, NetworkTokenElement[]> = {};
    for (const r of routes) {
        for (const t of r.tokens || []) {
            const el: NetworkTokenElement = { type: 'network_token', route: { token: t, route: r } };
            if (!tokenMap[t.symbol]) tokenMap[t.symbol] = [];
            tokenMap[t.symbol].push(el);
        }
    }
    const result: GroupedTokenElement[] = Object.entries(tokenMap)
        .map(([symbol, items]) => ({
            type: 'grouped_token',
            symbol,
            asset: items[0]?.route.token.asset ?? symbol,
            items
        }));
    return result;
}

// ---------- Sorting ----------
function sortNetworkTokens(
    route: NetworkRoute,
    balances: Record<string, NetworkBalance> | null
): Token[] {
    return [...(route.tokens || [])].sort((a, b) => {
        const balanceA = resolveTokenUSDBalance(route, a, balances || {});
        const balanceB = resolveTokenUSDBalance(route, b, balances || {});

        if (balanceB !== balanceA) {
            return balanceB - balanceA; // Descending by balance
        }

        return a.asset.localeCompare(b.asset); // Ascending by display asset
    });
}

// ---------- Resolvers ----------

function resolveSelectedRoute(values: SwapFormValues, direction: SwapDirection): NetworkRoute | undefined {
    return direction === 'from' ? values.from : values.to;
}

function resolveSelectedToken(values: SwapFormValues, direction: SwapDirection) {
    return direction === 'from' ? values.fromAsset : values.toAsset;
}

// ---------- Exchange ----------

function useExchangeRoutes({ values }: Props) {
    const { sourceExchanges, sourceRoutes } = useSettingsState();

    const apiClient = new LayerSwapApiClient()
    const exchangeRoutesURL = useMemo(() => resolveExchangesURLForSelectedToken(values, sourceRoutes), [values, sourceRoutes])
    const {
        data: apiResponse,
        isLoading,
    } = useSWR<ApiResponse<Exchange[]>>(exchangeRoutesURL, apiClient.fetcher, { keepPreviousData: true, dedupingInterval: 10000 })

    const defaultData = sourceExchanges || []
    const [exchangesRoutes, setExchangesData] = useState<Exchange[]>(defaultData)

    useEffect(() => {
        if (!isLoading && apiResponse?.data) setExchangesData(apiResponse.data)
    }, [apiResponse])

    const res = useMemo(() => exchangesRoutes.map(r => ({ ...r, cex: true } as { cex: true } & Exchange)), [exchangesRoutes])

    return { exchangesRoutes: res, isLoading }
}

function getSuggestedRoutes(routes: NetworkRoute[], balances: Record<string, NetworkBalance> | null, routesHistory: RoutesHistory, direction: SwapDirection, balancesLoading: boolean, limit: number = 4, skipBalanceGate: boolean = false, swapRecency?: SwapRouteRecency): (NetworkTokenElement | TokenSceletonElement)[] {
    // Ensure minimum of 4 suggestions
    const effectiveLimit = Math.max(4, limit);

    if (direction === "from" && !skipBalanceGate) {
        if (!balancesLoading && !balances)
            return []
        if (balancesLoading && direction === "from")
            return Array(effectiveLimit).fill({ type: "sceleton_token" });
    }

    // Let users pick the assets they hold even when the current destination has no route.
    const tokenElements = extractTokenElementsAsSuggested(routes).filter(t => direction === 'from' || t.route.token.status === 'active')
    return selectTop(tokenElements, sortSuggestedTokenElements(direction, balances, routesHistory, swapRecency), effectiveLimit)
}

const resolveTitle = (text: string): TitleElement => {
    return { type: 'group_title', text }
}

const normalize = (v?: string) => (v ?? "").toLowerCase();
