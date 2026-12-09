import { GasProps } from "./balanceModels"
import { LayerswapNetwork, LayerswapToken } from "../types"

export interface GasProvider {
    /** Pure input preparation. Return undefined while required inputs are unavailable. */
    prepareEstimate?(args: GasProps, enteredAmount?: string): GasProps | undefined
    supportsNetwork(network: LayerswapNetwork): boolean,
    getGas(args: GasProps): Promise<GasWithToken | undefined>
}

export type GasWithToken = {
    /** Expected fee in the native fee token. */
    gas: number,
    /** Maximum fee reserved for affordability checks, when it differs from the expected fee. */
    maxFee?: number,
    /** Fee required by the planned transaction, excluding any change absorbed into the fee. */
    requiredFee?: number,
    token: LayerswapToken
    /** Native amount that must stay in the account after the transfer and fee due to chain/account rules (e.g. Solana rent or a Monad delegated-account reserve). Not part of the fee. */
    reserve?: number
}
