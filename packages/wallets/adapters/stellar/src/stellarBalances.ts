import type { LayerswapToken, TokenBalance, LayerswapNetworkWithTokens } from '@layerswap/widget-types'
import { parseUnits } from '@layerswap/utils/common'
import { resolveStellarAsset } from './stellarNetwork'

type StellarBalanceLine = {
    balance: string
    selling_liabilities?: string
    asset_type: string
    asset_code?: string
    asset_issuer?: string
    is_authorized?: boolean
}

export type StellarAccountReserveData = {
    subentry_count: number
    num_sponsoring: number
    num_sponsored: number
}

export function createStellarZeroBalance(
    token: LayerswapToken,
    network: LayerswapNetworkWithTokens,
): TokenBalance {
    const asset = resolveStellarAsset(token)
    return {
        network: network.name,
        token: token.symbol,
        amount: 0n,
        request_time: new Date().toJSON(),
        decimals: token.decimals,
        isNativeCurrency: asset.isNative(),
    }
}

export function resolveStellarBalanceAmount(
    token: LayerswapToken,
    balances: readonly StellarBalanceLine[],
    reserve?: { account: StellarAccountReserveData, baseReserveInStroops: number },
): bigint {
    const asset = resolveStellarAsset(token)
    const line = asset.isNative()
        ? balances.find(balance => balance.asset_type === 'native')
        : balances.find(balance => (
            balance.asset_type === asset.getAssetType()
            && balance.asset_code === asset.getCode()
            && balance.asset_issuer === asset.getIssuer()
        ))
    if (!line) return 0n
    if (!asset.isNative() && line.is_authorized !== true) {
        throw new Error(`The ${token.symbol} trustline is not authorized`)
    }

    let spendable = parseUnits(line.balance, token.decimals) - parseUnits(line.selling_liabilities ?? 0, token.decimals)
    if (asset.isNative()) {
        if (!reserve) throw new Error('Stellar base reserve is unavailable')
        const { account, baseReserveInStroops } = reserve
        const reserveUnits = 2 + account.subentry_count + account.num_sponsoring - account.num_sponsored
        spendable -= BigInt(reserveUnits) * BigInt(baseReserveInStroops)
    }
    return spendable > 0n ? spendable : 0n
}

export function createUnfundedStellarBalances(
    tokens: readonly LayerswapToken[],
    network: LayerswapNetworkWithTokens,
): TokenBalance[] {
    return tokens.map(token => createStellarZeroBalance(token, network))
}
