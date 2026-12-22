import { type Wallet } from '../wallet';
import { LayerswapNetwork, NetworkRoute, LayerswapToken, type LayerswapNetworkWithTokens } from "../types"
import { TokenBalance } from "./balanceModels"

export type TransferProps = {
    network: LayerswapNetwork,
    token: LayerswapToken,
    callData: string
    /** Called immediately before wallet signing; may throw to cancel the request. */
    onWalletPrompt?: () => void
    encodedArgs?: string[] | null
    depositAddress?: string
    /** Transfer amount in base units of `token`. */
    amount: bigint
    /** Decimal `amount` of the deposit action, unchanged from the API. */
    depositAmount?: number
    swapId?: string
    userDestinationAddress?: string
    sequenceNumber?: number;
    selectedWallet: Wallet
    balances?: TokenBalance[] | undefined | null
    /** Selected destination route. Optional — only routed sources (e.g. a CCTP-forwarded
     *  withdrawal) need to know where the swap is going; on-chain sources ignore it. */
    destinationNetwork?: LayerswapNetwork
    destinationToken?: LayerswapToken
    /** Settings networks, for per-network endpoint overrides. Optional. */
    networks?: LayerswapNetworkWithTokens[]
    /** Address that owns the source balance, when it differs from the signing wallet
     *  (e.g. an off-chain account a routed source draws from). Optional. */
    sourceAddress?: string
    /** Backend source routes (from settings). Routed sources (e.g. Hyperliquid CCTP)
     *  use these to resolve the SAME destination the swap was created/priced against,
     *  so availability-based fallback can't diverge between pricing and signing. Optional. */
    sourceRoutes?: NetworkRoute[]
    /** Opt-in submission tracking for relayed withdrawals. Report `preparing` before
     *  setup/signing and `submitting` before sending the signed withdrawal to the
     *  provider. Report `not_submitted` only after a definitive provider refusal;
     *  transport failures and ambiguous responses must remain `submitting`. */
    onSubmissionStateChange?: (state: 'preparing' | 'submitting' | 'not_submitted') => void
}

/** Generic in-flight progress a provider may surface to the UI (e.g. a prerequisite signing step). */
export type TransferProgress = { title: string; description?: string }

/** Backend-built transfer instructions consumed by a wallet adapter. */
export type WithdrawalAction = {
    to_address?: string
    call_data?: string | null
    amount_in_base_units?: string
    token?: LayerswapToken
}

/** Adapter-owned withdrawal behavior. The widget has no provider-name registry. */
export type WalletWithdrawal = {
    id: string
    displayName: string
    preparationLabel?: string
    amountDecimals?: (token: LayerswapToken) => number
    /** The reviewed amount, in base units of the source token. */
    prepareTransfer: (action: WithdrawalAction | undefined, amount: bigint) =>
        Pick<TransferProps, 'amount' | 'depositAddress' | 'callData'>
        & Partial<Pick<TransferProps, 'token'>>
}

export interface TransferProvider {
    withdrawal?: WalletWithdrawal
    atomicBatch?: AtomicBatchProvider
    supportsNetwork(network: LayerswapNetwork): boolean
    executeTransfer(params: TransferProps, wallet?: Wallet, onProgress?: (info: TransferProgress | undefined) => void): Promise<string>
}

export type AtomicBatchContext = {
    network: LayerswapNetwork
    wallet: Wallet
    account: string
    signal?: AbortSignal
    onWalletPrompt?: () => void
}

export type AtomicBatchCall = { to: `0x${string}`; data: `0x${string}`; value: bigint }

/** IDs belong to the wallet call API and are never transaction hashes. */
export interface AtomicBatchProvider {
    getCapabilities(context: AtomicBatchContext, options?: { fresh?: boolean }): Promise<'supported' | 'ready' | 'unsupported'>
    submit(context: AtomicBatchContext & { calls: AtomicBatchCall[]; validBefore: number }): Promise<{ id: string }>
    getStatus(context: AtomicBatchContext, id: string): Promise<unknown>
}
