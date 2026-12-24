// Background failures repeat on every poll and do not mean a user's operation failed.
export const DIAGNOSTIC_ERROR_TYPES = [
    'BalanceResolverError', 'BalanceProviderError', 'MaxPriorityFeePerGasError',
    'FeesPerGasError', 'GasPriceError', 'GasProviderError', 'GasMiscalculation',
    'APIError', 'SwapCatchupError',
] as const
const diagnosticTypes = new Set<string>(DIAGNOSTIC_ERROR_TYPES)

/** The operation's lifecycle outcome owns impact; an interceptor does not. */
export function widgetErrorImpact(event: { type: string; reasonCode?: string }): 'diagnostic' | 'expected' | 'user' {
    if (event.reasonCode === 'user_rejected') return 'expected'
    return diagnosticTypes.has(event.type) ? 'diagnostic' : 'user'
}
