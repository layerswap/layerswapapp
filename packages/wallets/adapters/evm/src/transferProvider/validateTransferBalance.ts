import { ActionMessageType, type TransferProps } from '@layerswap/widget-types'
import { walletActionError } from '@layerswap/wallet-core/errors'
import { createPublicClient, erc20Abi, formatUnits } from 'viem'
import resolveChain from '../evmUtils/resolveChain'
import { resolveFallbackTransport } from '../evmUtils/resolveTransports'
import { parseNativeAmount } from '../evmUtils/parseNativeAmount'
import { resolveEVMGasPolicy } from '../gasProviders/evmGasPolicies'
import { resolveAccountBalanceReserve } from '../gasProviders/evmGasMath'
import { resolveOpStackFees, resolveOpStackL1Fee, resolveOpStackOperatorFee } from '../gasProviders/resolveOpStackAdditionalFees'
import type { resolveEVMTransactionRequest } from './resolveEVMTransactionRequest'

type Transaction = ReturnType<typeof resolveEVMTransactionRequest> & {
    gas?: bigint; gasPrice?: bigint; maxFeePerGas?: bigint
}

/** Check current funds after approvals and gas estimation, before asking the wallet to send. */
export async function validateTransferBalance(params: TransferProps, transaction: Transaction) {
    const { sourceAsset, network } = params
    if (!sourceAsset) return
    const { token, amount } = sourceAsset
    const account = transaction.account
    const client = createPublicClient({
        chain: resolveChain(network),
        transport: resolveFallbackTransport(network.nodes?.length ? network.nodes : [network.node_url]),
    })
    const sourceAmount = parseNativeAmount(amount, token.decimals)
    const policy = resolveEVMGasPolicy(Number(network.chain_id))
    let sourceBalance: bigint
    try {
        sourceBalance = token.contract
            ? await client.readContract({ address: token.contract as `0x${string}`, abi: erc20Abi,
                functionName: 'balanceOf', args: [account], blockTag: 'pending' })
            : await client.getBalance({ address: account, blockTag: 'pending' })
    } catch (error) {
        // Wallet-managed sends can still proceed when our balance RPC is unavailable.
        if (policy.transactionGasMode === 'wallet') return
        throw error
    }
    const fail = (message: string): never => {
        throw walletActionError(ActionMessageType.TransferBalanceChanged, {
            reasonCode: 'insufficient_funds', message,
        })
    }
    if (sourceBalance < sourceAmount) {
        fail(`Your current balance is ${formatUnits(sourceBalance, token.decimals)} ${token.symbol}. Refresh your balance and reduce the amount before creating a new swap.`)
    }

    const gasPrice = transaction.maxFeePerGas ?? transaction.gasPrice
    if (transaction.gas === undefined || gasPrice === undefined || !network.token) return
    const [nativeBalance, accountCode] = await Promise.all([
        client.getBalance({ address: account, blockTag: 'pending' }),
        client.getCode({ address: account }),
    ])
    // Contract wallets may sponsor gas. Keep the source-token check, but let
    // their wallet decide funding rather than assuming EOA fee semantics.
    if (accountCode && accountCode !== '0x') return

    const opStack = resolveOpStackFees(network, policy)
    const [l1Fee, operatorFee] = await Promise.all([
        opStack ? resolveOpStackL1Fee({ publicClient: client, oracle: opStack.oracle, transaction }) : 0n,
        opStack?.operatorFee ? resolveOpStackOperatorFee({ publicClient: client, oracle: opStack.oracle, gasLimit: transaction.gas }) : 0n,
    ])
    const maximumFee = transaction.gas * gasPrice + l1Fee + operatorFee
    const reserve = resolveAccountBalanceReserve({ policy, accountCode })
    // Native assets can have ERC-20 aliases (CELO, Arc USDC) with different
    // decimal counts. Compare economic amounts in native base units.
    const spendsNativeAsset = token.symbol === network.token.symbol
    const sourceNativeSpend = spendsNativeAsset
        ? parseNativeAmount(amount, network.token.decimals)
        : 0n
    const nativeSpend = sourceNativeSpend > transaction.value ? sourceNativeSpend : transaction.value
    if (nativeSpend + maximumFee + reserve > nativeBalance) {
        fail(spendsNativeAsset
            ? `Leave at least ${formatUnits(maximumFee + reserve, network.token.decimals)} ${network.token.symbol} for this transaction. Reduce the amount and create a new swap.`
            : `This transaction needs up to ${formatUnits(maximumFee + reserve, network.token.decimals)} ${network.token.symbol} for gas. Add gas funds and try again.`)
    }
}
