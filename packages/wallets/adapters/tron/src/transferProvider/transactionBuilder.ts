import { LayerswapToken } from "@layerswap/widget-types";
import { TronWeb } from 'tronweb';
// @ts-ignore
import { ContractParamter, Transaction, TransferContract } from 'tronweb/lib/esm/types';

type BuildIniitialTransactionProps = {
    tronWeb: TronWeb,
    token: LayerswapToken,
    depositAddress: string,
    amount: bigint,
    gas: bigint | undefined,
    issuerAddress: string
}

export const buildInitialTransaction = async (props: BuildIniitialTransactionProps): Promise<Transaction<ContractParamter> | Transaction<TransferContract>> => {
    const { token, depositAddress, amount, gas, issuerAddress, tronWeb } = props

    // native token
    if (!token.contract)
        return await tronWeb.transactionBuilder.sendTrx(depositAddress, Number(amount), issuerAddress)

    return (await tronWeb.transactionBuilder.triggerSmartContract(
        token.contract,
        "transfer(address,uint256)",
        {
            feeLimit: Number(gas) || 100000000,
        },
        [{ type: 'address', value: depositAddress }, { type: 'uint256', value: amount.toString() }],
        issuerAddress
    )).transaction

}
