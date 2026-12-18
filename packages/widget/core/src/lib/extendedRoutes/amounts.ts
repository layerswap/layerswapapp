import { formatUnits, parseUnits, tryParseUnits } from '@layerswap/utils'
import type { DecimalInput } from '@layerswap/widget-types'

export const DEFAULT_REAL_DECIMALS = 6

export const addDecimal = (left: DecimalInput, right: DecimalInput, decimals: number): string =>
    formatUnits(parseUnits(left, decimals) + parseUnits(right, decimals), decimals)

export const subtractDecimal = (left: DecimalInput, right: DecimalInput, decimals: number): string =>
    formatUnits(parseUnits(left, decimals) - parseUnits(right, decimals), decimals)

export const decimalToNumber = (value: DecimalInput): number => {
    const numberValue = Number(value)
    return Number.isFinite(numberValue) ? numberValue : 0
}

export const isPositiveDecimal = (value: DecimalInput | undefined, decimals: number | undefined): boolean =>
    decimals !== undefined && (tryParseUnits(value, decimals) ?? 0n) > 0n
