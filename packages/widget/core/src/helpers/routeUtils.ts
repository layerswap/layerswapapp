import { NetworkRoute } from "@layerswap/widget-types";
import { NetworkBalance } from "@layerswap/widget-types";
import { balanceToNumber } from "./balanceHelper";
import { NetworkTokenElement } from "../Models/Route";
import { RoutesHistory } from "@/stores/recentRoutesStore";
import { SwapDirection } from "@/components/Pages/Swap/Form/SwapFormValues";
import { getRouteRecency, type SwapRouteRecency } from "@/stores/swapRouteHistoryStore";

/**
 * Pure route-sorting utilities shared by `useFormRoutes` and the flat
 * RoutePicker list. Kept out of the hook module so they don't widen the hook's
 * public surface and can be reused without importing the hook.
 */

export const extractTokenElementsAsSuggested = (routes: NetworkRoute[]): NetworkTokenElement[] =>
    routes.flatMap(route => (route.tokens || []).map(token => ({ type: 'suggested_token', route: { token, route } })))

export const sortSuggestedTokenElements = (
    direction: SwapDirection,
    balances: Record<string, NetworkBalance> | null,
    routesHistory: RoutesHistory,
    swapRecency?: SwapRouteRecency,
) => (a: NetworkTokenElement, b: NetworkTokenElement) => {
    if (direction === "from" && balances) {
        const a_balance = getNetworkTokenElementBalance(a, balances)
        const b_balance = getNetworkTokenElementBalance(b, balances)
        if (a_balance !== b_balance) {
            return b_balance - a_balance
        }
    }
    if (swapRecency) {
        const a_recency = getRouteRecency(swapRecency, direction, a.route.route.name, a.route.token.symbol)
        const b_recency = getRouteRecency(swapRecency, direction, b.route.route.name, b.route.token.symbol)
        if (a_recency !== b_recency) {
            return b_recency - a_recency
        }
    }
    if (routesHistory) {
        const a_used = getUsedCount(a, routesHistory, direction)
        const b_used = getUsedCount(b, routesHistory, direction)
        if (a_used !== b_used) {
            return b_used - a_used
        }
    }

    const a_rank = getRank(a, direction)
    const b_rank = getRank(b, direction)
    return a_rank - b_rank
}

const tokenAmountsCache = new WeakMap<NetworkBalance, Map<string, number>>()

/** Token amount held on a network, for USD values and sorting, or 0 when unknown. */
export const getTokenBalanceAmount = (balances: Record<string, NetworkBalance> | null | undefined, networkName: string, symbol: string): number => {
    const networkBalance = balances?.[networkName]
    if (!networkBalance) return 0
    let amounts = tokenAmountsCache.get(networkBalance)
    if (!amounts) {
        amounts = new Map()
        for (const balance of networkBalance.balances || []) {
            if (!amounts.has(balance.token)) amounts.set(balance.token, balanceToNumber(balance))
        }
        tokenAmountsCache.set(networkBalance, amounts)
    }
    return amounts.get(symbol) || 0
}

/** Token amount held for a route/token, or 0 when unknown. */
export const getTokenElementBalanceAmount = (item: NetworkTokenElement, balances: Record<string, NetworkBalance> | null) =>
    getTokenBalanceAmount(balances, item.route.route.name, item.route.token.symbol)

/** The first `limit` items in `compare` order; same result as a stable sort + slice. */
export function selectTop<T>(items: T[], compare: (a: T, b: T) => number, limit: number): T[] {
    const top: T[] = []
    if (limit <= 0) return top
    for (const item of items) {
        if (top.length === limit && compare(item, top[limit - 1]) >= 0) continue
        let index = top.length
        while (index > 0 && compare(item, top[index - 1]) < 0) index--
        top.splice(index, 0, item)
        if (top.length > limit) top.pop()
    }
    return top
}

const getNetworkTokenElementBalance = (item: NetworkTokenElement, balances: Record<string, NetworkBalance>) => {
    return getTokenElementBalanceAmount(item, balances) * item.route.token.price_in_usd
}
const getUsedCount = (item: NetworkTokenElement, history: RoutesHistory, direction: SwapDirection) => {
    return direction === "from" ? history.sourceRoutes?.[item.route.route.name]?.[item.route.token.symbol] || 0 : history.destinationRoutes?.[item.route.route.name]?.[item.route.token.symbol] || 0
}
const getRank = (item: NetworkTokenElement, direction: SwapDirection) => {
    switch (direction) {
        case "from":
            return item.route.token.source_rank || 0;
        case "to":
            return item.route.token.destination_rank || 0
    }
}
