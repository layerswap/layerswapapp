import { InitialSettings } from "../Models/InitialSettings";
import { LayerSwapAppSettings } from "../Models/LayerSwapAppSettings";
import { Address } from "./address/Address";
import { SwapBasicData } from "./apiClients/layerSwapApiClient";
import type { NetworkRoute } from "@layerswap/widget-types";
import { SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import { mergeExtendedSourceRoutes } from "./extendedRoutes/registry";
import { findEntryExchange } from "@/helpers/manualSources";

export function generateSwapInitialValues(settings: LayerSwapAppSettings, queryParams: InitialSettings, type: 'cross-chain' | 'deposit-address', connectedAutofillNetworks?: Set<string>): SwapFormValues {
    queryParams = withDefaultSwapPair(settings, queryParams, type)
    const { destination_address, amount, fromAsset, toAsset, from, to, lockFromAsset, lockToAsset } = queryParams
    const { sourceRoutes: backendSourceRoutes, destinationRoutes, networks, extendedRouteFlags } = settings || {}

    // Resolve the raw query params to canonical settings names before the merge:
    // provider resolvers (e.g. the self-swap exclusion in pickPolymarketDestination)
    // compare exact-case, so passing `?to=polygon_mainnet` through unresolved would
    // keep an extended source available for its own intermediate.
    let destinationNetwork = destinationRoutes.find(l => l.name.toUpperCase() === to?.toUpperCase())
    const canonicalToAsset = destinationNetwork?.tokens?.find(c => c?.symbol?.toUpperCase() === toAsset?.toUpperCase())

    const sourceRoutes = mergeExtendedSourceRoutes(backendSourceRoutes, networks, destinationNetwork?.name, canonicalToAsset?.symbol, extendedRouteFlags)

    const lockedSourceCurrency = lockFromAsset ?
        sourceRoutes.find(l => l.name === from)
            ?.tokens?.find(c => c?.symbol?.toUpperCase() === fromAsset?.toUpperCase())
        : undefined
    const lockedDestinationCurrency = lockToAsset ?
        destinationRoutes.find(l => l.name === to)
            ?.tokens?.find(c => c?.symbol?.toUpperCase() === toAsset?.toUpperCase())
        : undefined

    const sourceNetwork = sourceRoutes.find(l => l.name.toUpperCase() === from?.toUpperCase())
    const funding = type === 'deposit-address' ? { depositMethod: 'deposit_address' as const } : resolveEntryFunding(settings, queryParams, sourceNetwork)

    // Deposit-address flow defaults to the top-ranked destination so the user
    // lands on a populated form — but only when a wallet is already connected.
    // Without a wallet there's no way to autofill the destination address, so
    // landing on a pre-picked destination would force the user to manually
    // enter an address before doing anything useful. We'd rather start blank
    // and prompt for a wallet connection first; `DepositAddressForm` applies
    // these defaults once the wallet connects.
    const hasAutofillWallet = !!connectedAutofillNetworks && connectedAutofillNetworks.size > 0
    if (!destinationNetwork && type === 'deposit-address' && hasAutofillWallet) {
        const rank = (r: { destination_rank?: number }) => r.destination_rank ?? Number.POSITIVE_INFINITY;
        const hasWallet = (r: { name: string }) =>
            !!connectedAutofillNetworks?.has(r.name.toLowerCase());
        destinationNetwork = [...destinationRoutes]
            .filter(r => r.tokens?.some(t => t.status === 'active'))
            .sort((a, b) => {
                const walletDiff = Number(hasWallet(b)) - Number(hasWallet(a));
                if (walletDiff !== 0) return walletDiff;
                return rank(a) - rank(b);
            })[0];
    }

    const initialSource = sourceNetwork ?? undefined
    const initialDestination = destinationNetwork ?? undefined

    const filteredSourceCurrencies = lockedSourceCurrency ?
        [lockedSourceCurrency]
        : sourceNetwork?.tokens

    const filteredDestinationCurrencies = lockedDestinationCurrency ?
        [lockedDestinationCurrency]
        : destinationNetwork?.tokens

    let initialAddress =
        destination_address && initialDestination && Address.isValid(destination_address, destinationNetwork) ? destination_address : "";

    let initialSourceCurrency = filteredSourceCurrencies?.find(c => c.symbol?.toUpperCase() == fromAsset?.toUpperCase())
    if (!initialSourceCurrency && !fromAsset && sourceNetwork) {
        initialSourceCurrency = filteredSourceCurrencies?.sort((a, b) => a.asset.localeCompare(b.asset))?.find(c => c.status === "active")
    }

    let initialDestinationCurrency = filteredDestinationCurrencies?.find(c => c.symbol?.toUpperCase() == toAsset?.toUpperCase())
    if (!initialDestinationCurrency && !toAsset && destinationNetwork) {
        if (funding.depositMethod === 'deposit_address') {
            const rank = (t: { destination_rank?: number }) => t.destination_rank ?? Number.POSITIVE_INFINITY;
            initialDestinationCurrency = filteredDestinationCurrencies
                ?.filter(c => c.status === "active")
                ?.sort((a, b) => rank(a) - rank(b))[0];
        } else {
            initialDestinationCurrency = filteredDestinationCurrencies?.sort((a, b) => a.asset.localeCompare(b.asset))?.find(c => c.status === "active")
        }
    }

    //TODO this looks wrong
    let initialAmount =
        (lockedDestinationCurrency && amount) || (initialDestinationCurrency ? amount : '')

    const result: SwapFormValues = {
        ...funding,
        from: initialSource,
        to: initialDestination,
        amount: type === 'cross-chain' ? initialAmount : undefined,
        fromAsset: initialSourceCurrency,
        toAsset: initialDestinationCurrency,
        destination_address: initialAddress ? initialAddress : '',
    }

    return result
}

/** Maps entry links, including the legacy `defaultTab` values, onto the form's funding source. */
function resolveEntryFunding(settings: LayerSwapAppSettings, query: InitialSettings, source: NetworkRoute | undefined): Pick<SwapFormValues, 'depositMethod' | 'fromExchange'> {
    const { defaultTab, depositMethod } = query
    if (defaultTab !== 'swap') {
        const fromExchange = findEntryExchange(settings.sourceExchanges, query)
        if (fromExchange || defaultTab === 'cex' || defaultTab === 'deposit') return { depositMethod: 'deposit_address', fromExchange }
    }
    if (depositMethod === 'deposit_address' && source && !source.deposit_methods?.includes('deposit_address')) return {}
    return { depositMethod: depositMethod === 'wallet' || depositMethod === 'deposit_address' ? depositMethod : undefined }
}

/** Defaults are only for an unconfigured swap, never a partial partner route. */
function withDefaultSwapPair(settings: LayerSwapAppSettings, query: InitialSettings, type: string): InitialSettings {
    const hasConfiguredRoute = query.from || query.to || query.fromAsset || query.toAsset || query.fromExchange
    const hasRouteRestrictions = query.lockFrom || query.lockTo || query.lockFromAsset || query.lockToAsset || query.hideFrom || query.hideTo
    if (type !== 'cross-chain' || hasConfiguredRoute || hasRouteRestrictions) {
        return query
    }

    const source = settings.sourceRoutes.find(route => route.name === 'BITCOIN_MAINNET')
    const destination = settings.destinationRoutes.find(route => route.name === 'ETHEREUM_MAINNET')
    const sourceToken = source?.tokens.find(token => token.symbol === 'BTC' && token.status === 'active')
    const destinationToken = destination?.tokens.find(token => token.symbol === 'ETH' && token.status === 'active')
    if (!source || !destination || !sourceToken || !destinationToken) {
        return query
    }

    return { ...query, from: source.name, fromAsset: sourceToken.symbol, to: destination.name, toAsset: destinationToken.symbol }
}


export function generateSwapInitialValuesFromSwap(swapResponse: SwapBasicData, refuel: boolean, settings: LayerSwapAppSettings): SwapFormValues {
    const {
        destination_address,
        requested_amount,
        source_network,
        destination_network,
        source_token,
        destination_token,
        source_exchange,
        use_deposit_address
    } = swapResponse

    const { sourceRoutes, destinationRoutes } = settings || {}

    const from = sourceRoutes.find(l => l.name === source_network.name);
    const to = destinationRoutes.find(l => l.name === destination_network.name);

    const fromCurrency = from?.tokens.find(c => c.symbol === source_token.symbol);
    const toCurrency = to?.tokens.find(c => c.symbol === destination_token.symbol);

    const result: SwapFormValues = {
        from,
        to,
        amount: requested_amount,
        // A form remount can reuse an open review draft. Restore its intent as
        // well as its amount so the controller can keep that draft synchronized.
        // Created swaps remain protected by the swap provider's execution lock.
        amountMode: swapResponse.amountMode,
        amountPresetSource: swapResponse.amountPresetSource,
        fromAsset: fromCurrency,
        toAsset: toCurrency,
        destination_address,
        refuel: !!refuel,
        fromExchange: use_deposit_address ? source_exchange : undefined,
        depositMethod: use_deposit_address ? 'deposit_address' : 'wallet',
    }

    return result
}
