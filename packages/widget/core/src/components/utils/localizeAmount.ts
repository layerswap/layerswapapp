import type { Locale } from '@layerswap/ui-kit/localization'

// Keep the precision, rounding and currency markers from the existing en-US formatters.
// Only apply this to display values, never to form or transaction data.
export function localizeAmount(value: string | number, locale: Locale): string {
    const text = String(value)
    return locale === 'ru' ? text.replaceAll(',', '\u00a0').replace('.', ',') : text
}

export function formatUsdFee(value: number | null | undefined, locale: Locale): string | null {
    if (value == null) return null
    return localizeAmount(value < 0.01 ? '<$0.01' : `$${value.toFixed(2)}`, locale)
}
