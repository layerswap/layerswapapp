import { SwapDirection, SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues"
import AppSettings from "@/lib/AppSettings"
import { resolveExtendedRoutePlan } from "@/lib/extendedRoutes/registry"
import { NetworkRoute } from "@layerswap/widget-types"
import { wantsFrontendSwap } from "@/helpers/swapFlow"

export const resolveExchangesURLForSelectedToken = (values: SwapFormValues, sourceRoutes?: NetworkRoute[]) => {

    const include_unmatched = 'true'
    const include_swaps = 'false'
    const include_unavailable = 'true'

    const { from, fromAsset: fromCurrency } = values

    // Extended sources are unknown to the backend, so query exchanges against
    // the real source selected by the route plan (with availability fallback).
    const extendedPlan = resolveExtendedRoutePlan({
        sourceNetworkName: from?.name,
        sourceTokenSymbol: fromCurrency?.symbol,
        availableRoutes: sourceRoutes,
    })
    const sourceNetworkName = extendedPlan?.mapping.real.networkName ?? from?.name
    const sourceTokenSymbol = extendedPlan?.mapping.real.tokenSymbol ?? fromCurrency?.symbol

    const params = new URLSearchParams({
        include_unmatched,
        include_swaps,
        include_unavailable,
        ...(sourceNetworkName && sourceTokenSymbol ?
            {
                ['source_network']: sourceNetworkName,
                ['source_token']: sourceTokenSymbol,
            }
            : {}
        )
    });

    const sourcesURL = `/source_exchanges?${params.toString()}`

    return sourcesURL

}

export const resolveExchangeHistoricalNetworksURL = (direction: SwapDirection, { fromExchange, to, toAsset }: { fromExchange?: string | undefined; to?: string | undefined; toAsset?: string | undefined }) => {
    if (direction === "from" && fromExchange && to && toAsset) {
        const params = new URLSearchParams({
            source_exchange: fromExchange,
            destination_network: to,
            destination_token: toAsset,
        })
        return `/exchange_withdrawal_networks?${params.toString()}`
    }

    return null
}

/** Returns null when the settings already hold the requested list, so nothing needs fetching. */
export const resolveNetworkRoutesURL = (direction: SwapDirection, values: SwapFormValues, networkTypes?: string[], sourceRoutes?: NetworkRoute[], destinationRoutes?: NetworkRoute[]) => {

    const { from, to, fromAsset: fromCurrency, toAsset: toCurrency, fromExchange, toExchange, depositMethod } = values

    const selectednetwork = direction === "from" ? to : from
    const selectedToken = direction === "from" ? toCurrency?.symbol : fromCurrency?.symbol

    const isCEX = fromExchange || toExchange
    const hasDepositAddress = depositMethod === 'deposit_address'
    const useFrontendSwap = wantsFrontendSwap({
        depositMethod,
        sourceNetwork: from?.name,
        destinationNetwork: to?.name,
    })

    // Once a source is picked, deposit-address destinations stay bound to it and
    // keep unreachable entries listed as unavailable instead of dropping them.
    const unboundDestination = hasDepositAddress && direction === 'to' && !from
    const boundDepositDestination = hasDepositAddress && direction === 'to' && !!from && !isCEX
    const includeUnreachable = !hasDepositAddress || boundDepositDestination

    // For source picking in the deposit-address flow we want the API to return
    // only sources that can actually route to the destination via a deposit-address
    // swap. `include_swaps` returns the broader set (incl. unreachable ones), which
    // makes the picker disagree with the auto-picker.
    const useDepositAddressSwaps = hasDepositAddress && direction === 'from'

    // Listing destinations for an extended source: substitute the real source
    // selected by the route plan (with availability fallback) and force the
    // deposit-address swap set.
    const extendedPlan = direction === 'to' ? resolveExtendedRoutePlan({
        sourceNetworkName: from?.name,
        sourceTokenSymbol: fromCurrency?.symbol,
        availableRoutes: sourceRoutes,
    }) : undefined

    let networkName = isCEX || unboundDestination ? undefined : selectednetwork?.name
    let tokenName = isCEX || unboundDestination ? undefined : selectedToken
    if (extendedPlan && !isCEX) {
        networkName = extendedPlan.mapping.real.networkName
        tokenName = extendedPlan.mapping.real.tokenSymbol
    }

    const settingsRoutes = direction === 'from' ? sourceRoutes : destinationRoutes
    if (settingsRoutes?.length && !networkName && !isCEX && !hasDepositAddress && !networkTypes && useFrontendSwap) return null

    return resolveRoutesURLForSelectedToken({
        direction,
        network: networkName,
        token: tokenName,
        includes: { unmatched: includeUnreachable, unavailable: includeUnreachable, swaps: !isCEX },
        networkTypes,
        hasDepositAddress,
        useDepositAddressSwaps: useDepositAddressSwaps || boundDepositDestination || !!extendedPlan,
        useFrontendSwap,
    })
}

type IncludeOptions = {
    unavailable: boolean,
    unmatched: boolean,
    swaps: boolean
}
type ResolveRoutesURLForSelectedTokenProps = {
    direction: SwapDirection,
    network: string | undefined,
    token: string | undefined,
    includes: IncludeOptions,
    networkTypes?: string[],
    hasDepositAddress?: boolean,
    useDepositAddressSwaps?: boolean,
    useFrontendSwap: boolean,
}
export const resolveRoutesURLForSelectedToken = ({ direction, network, token, includes, networkTypes, hasDepositAddress, useDepositAddressSwaps, useFrontendSwap = true }: ResolveRoutesURLForSelectedTokenProps) => {

    const include_unmatched = includes.unmatched ? 'true' : 'false'
    const include_unavailable = includes.unavailable ? 'true' : 'false'

    const params = new URLSearchParams({
        include_unmatched,
        include_unavailable,
        ...(useDepositAddressSwaps
            ? { include_swaps_via_deposit_address: 'true' }
            : { include_swaps: includes.swaps ? 'true' : 'false' }),
        ...(networkTypes ? { network_types: networkTypes?.join(',') } : {}),
        ...(hasDepositAddress ? { has_deposit_address: 'true' } : {}),
        use_frontend_swap: String(useFrontendSwap),
        ...(network ?
            {
                [direction === 'to' ? 'source_network' : 'destination_network']: network,
            }
            : {}
        ),
        ...(network && token ?
            {
                [direction === 'to' ? 'source_network' : 'destination_network']: network,
                [direction === 'to' ? 'source_token' : 'destination_token']: token,
            }
            : {}
        )
    });

    const availableNetworkTypes = AppSettings.AvailableSourceNetworkTypes;
    const networkTypesQuery = availableNetworkTypes?.all ? '' : availableNetworkTypes?.networks?.map(type => `network_types=${type}`).join('&') || '';
    const sourceRoutesURL = `/sources?${params.toString()}${networkTypesQuery ? `&${networkTypesQuery}` : ''}`
    const destinationRoutesURL = `/destinations?${params.toString()}`
    const result = direction === "from" ? sourceRoutesURL : destinationRoutesURL

    return result
}
