import type { Network, Token } from '@layerswap/widget-types'
import type { DepositAction } from '@/lib/apiClients/layerSwapApiClient'
import { depositActionUnits, isTransferAction, matchesDepositAsset } from '@/helpers/depositActions'

export function resolveDepositTransfer(action: DepositAction | undefined, network: Network | undefined, token: Token | undefined, address: string | undefined) {
    if (!action || !isTransferAction(action) || !network || !token || !address
        || !action.to_address
        || !matchesDepositAsset(action, network, token)
        || (action.from_address && action.from_address.toLowerCase() !== address.toLowerCase())) return undefined
    const amount = depositActionUnits(action)
    if (amount === undefined) return undefined
    return {
        amount,
        transaction: {
            recipientAddress: action.to_address,
            callData: action.call_data ?? '',
        },
    }
}
