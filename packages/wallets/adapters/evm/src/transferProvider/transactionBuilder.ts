import { TransferProps } from "@layerswap/widget-types";
import { resolveEVMTransactionGasParameters } from "../gasProviders/resolveEVMTransactionGasParameters"
import { resolveEVMTransactionRequest } from "./resolveEVMTransactionRequest"
import { validateTransferBalance } from './validateTransferBalance'

export const transactionBuilder = async (params: TransferProps) => {
    const { network, selectedWallet } = params
    const tx = resolveEVMTransactionRequest({ ...params, account: selectedWallet.address as `0x${string}` })

    const gasParameters = await resolveEVMTransactionGasParameters({
        network,
        account: tx.account,
        to: tx.to,
        data: tx.data,
        value: tx.value,
    })

    const transaction = gasParameters ? { ...tx, ...gasParameters } : tx
    await validateTransferBalance(params, transaction)
    return transaction
}
