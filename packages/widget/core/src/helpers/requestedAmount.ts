import { formatUnits, tryParseUnits } from '@layerswap/utils'
import type { DepositAction, SwapBasicData } from '@/lib/apiClients/layerSwapApiClient'

/** JSON numbers round long amounts. Restores the exact text from a source that rounds to the same number. */
export function exactRequestedAmount(
    { requested_amount, source_token }: Pick<SwapBasicData, 'requested_amount' | 'source_token'>,
    enteredAmount: string | undefined,
    depositActions: DepositAction[] | undefined,
): string {
    const actionAmounts = depositActions?.map(action => {
        const units = tryParseUnits(action.amount_in_base_units, 0)
        return units && formatUnits(units, source_token.decimals)
    }) ?? []
    return [enteredAmount, ...actionAmounts].find(amount => amount && Number(amount) === Number(requested_amount)) || requested_amount
}
