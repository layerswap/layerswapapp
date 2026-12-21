import { DecimalInput, Network, Token } from "@layerswap/widget-types";
import { CreateSwapParams, Quote } from "@/lib/apiClients/layerSwapApiClient";
import { parseHmsString } from "@/components/utils/formatTime";
import { ExtendedRoutePlan, ResolvedExtendedMapping, requiredDepositMethod } from "@layerswap/widget-types";
import { baseUnitsToNumber, maxBigInt, parseUnits, tryParseUnits } from "@layerswap/utils";
import { addDecimal, decimalToNumber, DEFAULT_REAL_DECIMALS, isPositiveDecimal } from "./amounts";

export type ApiLimits = {
    min_amount: DecimalInput
    min_amount_in_usd: number
    max_amount: DecimalInput
    max_amount_in_usd: number
}

export type RouteLimits = {
    minAmount: bigint
    maxAmount: bigint
    minAmountInUsd: number
    maxAmountInUsd: number
}

/** API limits in source base units. Extended routes add their flat fee and raise
 * the minimum to the provider's own (e.g. the Polymarket bridge's minimum checkout). */
export function resolveRouteLimits(limits: ApiLimits | undefined, decimals: number | undefined, mapping?: ResolvedExtendedMapping): RouteLimits | undefined {
    if (!limits || decimals === undefined) return undefined
    // Round up before forwarding can truncate the minimum at the real token's precision.
    const minDecimals = mapping ? Math.min(decimals, mapping.realDecimals ?? DEFAULT_REAL_DECIMALS) : decimals
    const lowerBound = tryParseUnits(limits.min_amount, minDecimals, 'up')
    const max = tryParseUnits(limits.max_amount, decimals)
    if (lowerBound === undefined || max === undefined) return undefined
    const min = lowerBound * 10n ** BigInt(decimals - minDecimals)
    if (!mapping) return { minAmount: min, maxAmount: max, minAmountInUsd: limits.min_amount_in_usd, maxAmountInUsd: limits.max_amount_in_usd }

    const minForPrice = Number(limits.min_amount)
    const maxForPrice = Number(limits.max_amount)
    const pricePerToken =
        minForPrice > 0 ? limits.min_amount_in_usd / minForPrice
            : maxForPrice > 0 ? limits.max_amount_in_usd / maxForPrice
                : 1
    // The source token can have fewer decimals than the real route.
    const flatFee = tryParseUnits(mapping.flatFee, decimals, 'exact')
    if (flatFee === undefined) return undefined
    const minAmount = maxBigInt(min + flatFee, parseUnits(mapping.minAmount ?? '0', decimals, 'up'))
    const maxAmount = max + flatFee

    return {
        minAmount,
        maxAmount,
        minAmountInUsd: baseUnitsToNumber(minAmount, decimals) * pricePerToken,
        maxAmountInUsd: baseUnitsToNumber(maxAmount, decimals) * pricePerToken,
    }
}

/**
 * Re-denominate a backend quote so the source side reads as the extended
 * network/token: requested_amount = A, fee += flatFee, completion += extra time.
 */
export function transformQuoteForExtendedRoute(
    quote: Quote | undefined,
    mapping: ResolvedExtendedMapping,
    extendedNetwork: Network,
    extendedToken: Token,
    sourceAmount: DecimalInput,
): Quote | undefined {
    if (!quote?.quote) return quote
    const feeDecimals = Math.max(extendedToken.decimals, mapping.realDecimals ?? DEFAULT_REAL_DECIMALS)
    const addFlatFee = (amount: number) => decimalToNumber(addDecimal(amount, mapping.flatFee, feeDecimals))
    const sourcePriceInUsd = extendedToken.price_in_usd || quote.quote.source_token?.price_in_usd || 0

    return {
        ...quote,
        quote: {
            ...quote.quote,
            source_network: extendedNetwork,
            source_token: { ...extendedToken, price_in_usd: sourcePriceInUsd },
            requested_amount: decimalToNumber(sourceAmount),
            total_fee: addFlatFee(quote.quote.total_fee),
            total_fee_in_usd: quote.quote.total_fee_in_usd + decimalToNumber(mapping.flatFee) * sourcePriceInUsd,
            blockchain_fee: addFlatFee(quote.quote.blockchain_fee),
            avg_completion_time: addSecondsToHms(quote.quote.avg_completion_time, mapping.extraCompletionSeconds),
        },
    }
}

function addSecondsToHms(value: string | undefined, addSeconds: number): string {
    const parts = parseHmsString(value)
    const base = parts ? parts.hours * 3600 + parts.minutes * 60 + parts.seconds : 0
    const total = base + addSeconds
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export type ExtendedCreateSwapParamsArgs = {
    plan: ExtendedRoutePlan
    sourceDecimals: number
    destinationNetworkName: string
    destinationTokenSymbol: string
    destinationAddress: string
    referenceId?: string
    refuel?: boolean
    sourceAddress?: string
    useFrontendSwap: boolean
}

export function buildCreateSwapParamsForExtendedRoute({
    plan,
    sourceDecimals,
    destinationNetworkName,
    destinationTokenSymbol,
    destinationAddress,
    referenceId,
    refuel,
    sourceAddress,
    useFrontendSwap,
}: ExtendedCreateSwapParamsArgs): CreateSwapParams {
    if (tryParseUnits(plan.mapping.flatFee, sourceDecimals, 'exact') === undefined) {
        throw new Error('The route fee exceeds the source token precision.')
    }
    if (!plan.realAmount) throw new Error('Extended route amount is missing')
    if (!isPositiveDecimal(plan.realAmount, plan.mapping.realDecimals ?? DEFAULT_REAL_DECIMALS)) {
        throw new Error('Extended route amount is invalid')
    }

    const { provider } = plan.mapping

    return {
        amount: plan.realAmount,
        source_network: plan.mapping.real.networkName,
        source_token: plan.mapping.real.tokenSymbol,
        destination_network: destinationNetworkName,
        destination_token: destinationTokenSymbol,
        destination_address: destinationAddress,
        reference_id: referenceId,
        refuel: !!refuel,
        use_deposit_address: requiredDepositMethod(provider) === 'deposit_address',
        use_frontend_swap: useFrontendSwap && provider.supportsFrontendSwap !== false,
        use_gasless: false,
        source_address: undefined,
        refund_address: provider.requiresRefundAddress ? sourceAddress : undefined,
    }
}
