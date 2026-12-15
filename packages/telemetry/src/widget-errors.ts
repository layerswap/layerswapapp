// Background failures repeat on every poll and do not mean a user's operation failed.
const DIAGNOSTIC_TYPES = new Set([
    'BalanceResolverError', 'BalanceProviderError', 'MaxPriorityFeePerGasError',
    'FeesPerGasError', 'GasPriceError', 'GasProviderError', 'GasMiscalculation',
    'APIError', 'SwapCatchupError',
])

/** The operation's lifecycle outcome owns impact; an interceptor does not. */
export function widgetErrorImpact(event: { type: string; reasonCode?: string }): 'diagnostic' | 'expected' | 'user' {
    if (event.reasonCode === 'user_rejected') return 'expected'
    return DIAGNOSTIC_TYPES.has(event.type) ? 'diagnostic' : 'user'
}
