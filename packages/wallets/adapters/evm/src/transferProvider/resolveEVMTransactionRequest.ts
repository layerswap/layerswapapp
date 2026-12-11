import type { TransferProps } from '@layerswap/widget-types'

/** The same transaction payload is used when quoting gas and requesting a wallet transfer. */
export const resolveEVMTransactionRequest = ({
    amount,
    callData,
    depositAddress,
    network,
    token,
    account,
}: Pick<TransferProps, 'amount' | 'callData' | 'depositAddress' | 'network' | 'token'> & {
    account: `0x${string}`
}) => ({
    chainId: Number(network.chain_id),
    to: depositAddress as `0x${string}`,
    value: token.contract ? 0n : amount,
    data: (callData || '0x') as `0x${string}`,
    account,
})
