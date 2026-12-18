import { capabilitiesForChain, type GasWithToken, type LayerswapNetwork, type LayerswapToken, type Wallet } from '@layerswap/widget-types'
import { mulDivUp, tryParseUnits } from '@layerswap/utils/common'
import { erc20Abi, type PublicClient } from 'viem'

type NativeGas = Pick<GasWithToken, 'gas' | 'maxFee' | 'reserve'>
type PricedToken = LayerswapToken & { price_in_usd?: number }

const PRICE_DECIMALS = 18

/**
 * Prices the fee in the transferred token when the wallet pays gas in tokens
 * (EIP-5792 `alternateGasFees`), the native balance cannot cover it, and the
 * token balance left after the transfer can. Otherwise the native fee stands.
 */
export async function resolveTokenPaidGas({ publicClient, network, token, wallet, account, amount, nativeGas }: {
    publicClient: PublicClient
    network: LayerswapNetwork & { token?: PricedToken }
    token: PricedToken
    wallet: Wallet | undefined
    account: `0x${string}`
    amount: bigint | undefined
    nativeGas: NativeGas
}): Promise<GasWithToken | undefined> {
    // A preliminary estimate or a zero-value contract call does not tell us
    // how many tokens will remain available to cover the fee.
    if (amount === undefined || amount <= 0n) {
        return undefined
    }
    const nativeToken = network.token
    const nativePrice = tryParseUnits(nativeToken?.price_in_usd, PRICE_DECIMALS)
    const tokenPrice = tryParseUnits(token.price_in_usd, PRICE_DECIMALS)
    const chains = wallet?.metadata?.capabilities?.[account.toLowerCase()]
    if (!token.contract || !nativeToken || nativeGas.reserve || !nativePrice || !tokenPrice
        || capabilitiesForChain(chains, Number(network.chain_id))?.alternateGasFees !== true) {
        return undefined
    }

    const [nativeBalance, tokenBalance] = await Promise.all([
        publicClient.getBalance({ address: account }),
        publicClient.readContract({ address: token.contract as `0x${string}`, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
    ])
    const requiredFee = nativeGas.maxFee ?? nativeGas.gas
    if (nativeBalance >= requiredFee) {
        return undefined
    }

    const tokenScale = nativePrice * 10n ** BigInt(token.decimals)
    const nativeScale = tokenPrice * 10n ** BigInt(nativeToken.decimals)
    const toToken = (nativeAmount: bigint) => mulDivUp(nativeAmount, tokenScale, nativeScale)
    if (tokenBalance < amount + toToken(requiredFee)) {
        return undefined
    }

    return {
        gas: toToken(nativeGas.gas),
        ...(nativeGas.maxFee != null ? { maxFee: toToken(nativeGas.maxFee) } : {}),
        token,
    }
}
