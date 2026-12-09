import type { Connector } from '@wagmi/core'
import { normalizeWalletErrorCode } from '@layerswap/wallet-core/errors'

type Authorization = { chainId: number; account: `0x${string}` }
type RecoverableConnector = Connector & {
    reauthorize?: (authorization: Authorization) => Promise<void>
}

const unauthorizedRequests = new WeakMap<Connector, Authorization>()

export function rememberMetaMaskUnauthorized(connector: Connector, authorization: Authorization, error: unknown) {
    if (connector.id === 'metaMaskSDK' && normalizeWalletErrorCode(error) === 'unauthorized') {
        unauthorizedRequests.set(connector, authorization)
        return true
    }
    return false
}

/** Called once at the start of a new user attempt, never from the send catch block. */
export async function recoverMetaMaskAuthorization(connector: RecoverableConnector, authorization: Authorization) {
    const failed = unauthorizedRequests.get(connector)
    if (!failed || !connector.reauthorize) return false
    if (failed.chainId !== authorization.chainId || failed.account.toLowerCase() !== authorization.account.toLowerCase()) return false
    try {
        await connector.reauthorize(authorization)
    } catch (error) {
        if (normalizeWalletErrorCode(error) === 'wallet_disconnected') {
            unauthorizedRequests.delete(connector)
        }
        throw error
    }
    unauthorizedRequests.delete(connector)
    return true
}

export async function describeMetaMaskUnauthorized(connector: Connector, authorization: Authorization, renewed: boolean, cause: unknown) {
    // These are SDK session reads, not additional wallet permission prompts.
    // Account exposure is diagnostic evidence, not proof of chain permission.
    const [chain, accounts] = await Promise.allSettled([connector.getChainId(), connector.getAccounts()])
    const selectedChain = chain.status === 'fulfilled' ? chain.value : 'unavailable'
    const accountExposed = accounts.status === 'fulfilled'
        ? accounts.value.some(account => account.toLowerCase() === authorization.account.toLowerCase())
        : 'unavailable'
    return new Error(`MetaMask authorization failed: requested chain ${authorization.chainId}, selected chain ${selectedChain}, account exposed ${accountExposed}, permissions renewed ${renewed}.`, { cause })
}
