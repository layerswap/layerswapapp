import type { NetworkRoute, Token } from '@layerswap/widget-types';
import type { Exchange, ExchangeNetwork } from '@/Models/Exchange';

type ManualSource = { network: NetworkRoute, token: Token };

/** Sources that accept a manual transfer, limited to what the exchange can withdraw to when one is selected. */
export function resolveManualSources(routes: NetworkRoute[], exchangeNetworks?: Pick<ExchangeNetwork, 'network' | 'token'>[]): NetworkRoute[] {
    return routes
        .filter(route => route.deposit_methods?.includes('deposit_address'))
        .map(route => ({
            ...route,
            tokens: route.tokens?.filter(token => token.status === 'active'
                && (!exchangeNetworks || exchangeNetworks.some(n => n.network.name === route.name && n.token.symbol === token.symbol))) ?? [],
        }))
        .filter(route => route.tokens.length > 0);
}

/**
 * Picks the top-ranked source for a manual transfer. With `preferredToken`, a
 * route that keeps the same token wins over a better-ranked one that doesn't.
 * The deposit widget's prefetcher must agree with the form, so neither passes it.
 */
export function pickAutoSource(routes: NetworkRoute[] | undefined, preferredToken?: string): ManualSource | undefined {
    // Use ?? so rank 0 (the best possible value) isn't coerced to the sentinel.
    const rank = (r: { source_rank?: number }) => r.source_rank ?? Number.POSITIVE_INFINITY;
    const candidates = [...routes ?? []]
        .sort((a, b) => rank(a) - rank(b))
        .map(network => ({ network, tokens: network.tokens?.filter(t => t.status === 'active').sort((a, b) => rank(a) - rank(b)) ?? [] }))
        .filter(({ tokens }) => tokens.length > 0);

    const sameToken = preferredToken && candidates.find(({ tokens }) => tokens.some(t => t.symbol === preferredToken));
    if (sameToken) return { network: sameToken.network, token: sameToken.tokens.find(t => t.symbol === preferredToken)! };

    return candidates[0] && { network: candidates[0].network, token: candidates[0].tokens[0] };
}

/** The exchange an entry link names, through `fromExchange` or an exchange name in `from`. */
export function findEntryExchange<T extends Pick<Exchange, 'name'>>(exchanges: T[] | undefined, { from, fromExchange }: { from?: string, fromExchange?: string }): T | undefined {
    const byName = (name?: string) => name ? exchanges?.find(e => e.name.toUpperCase() === name.toUpperCase()) : undefined;
    return byName(fromExchange) ?? byName(from);
}

const PREFERRED_EXCHANGES = ['BINANCE', 'OKEX', 'BYBIT', 'COINBASE', 'GATEIO'];

export function sortExchanges(exchanges: Exchange[]): Exchange[] {
    const rank = (e: Exchange) => {
        const index = PREFERRED_EXCHANGES.indexOf(e.name.toUpperCase());
        return index === -1 ? PREFERRED_EXCHANGES.length : index;
    };
    return [...exchanges].sort((a, b) => rank(a) - rank(b) || a.display_name.localeCompare(b.display_name));
}
