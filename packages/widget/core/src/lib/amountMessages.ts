import type { Token } from '@layerswap/widget-types'
import { ceilUsd } from '@/components/utils/formatUsdAmount'
import { formatUnits } from '@layerswap/utils'

export function minimumAmountMessage(minimum: bigint, token: Pick<Token, 'symbol' | 'decimals'>, minimumInUsd?: number, isUsdMode = false): string {
    const amount = isUsdMode && minimumInUsd != null
        ? `$${ceilUsd(minimumInUsd)}`
        : `${formatUnits(minimum, token.decimals)} ${token.symbol}`
    return `Minimum is ${amount}`
}
