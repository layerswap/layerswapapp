import type { Wallet } from '@layerswap/widget-types'
import type { WalletAccount } from 'starknet-rpc'
import { useStarknetStore } from './starknetStore'

type Provider = WalletAccount['walletProvider']
type NetworkHandler = Parameters<WalletAccount['onNetworkChanged']>[0]
const builders = new WeakMap<WalletAccount, (address: string) => Wallet>()
const observedProviders = new WeakMap<Provider, { revision: number, pending: number, cleanup: () => void }>()

export function toStarknetChainHex(chainId: string | bigint | number | null | undefined): string | undefined {
    if (chainId == null || chainId === '') return undefined
    if (typeof chainId !== 'string') return `0x${chainId.toString(16)}`
    if (chainId.startsWith('0x') || chainId.startsWith('0X')) return chainId.toLowerCase()
    let hex = ''
    for (let i = 0; i < chainId.length; i++) {
        hex += chainId.charCodeAt(i).toString(16).padStart(2, '0')
    }
    return `0x${hex}`
}

function connectedWallet(provider: Provider) {
    return useStarknetStore.getState().connectedWallets.find(
        wallet => wallet.metadata?.starknetAccount?.walletProvider === provider,
    )
}

export function isCurrentStarknetAccount(account: WalletAccount) {
    // Custom connections own their own lifecycle.
    return !builders.has(account) || connectedWallet(account.walletProvider)?.metadata?.starknetAccount === account
}

export async function matchesSelectedAccount(account: WalletAccount, address: string) {
    if (!builders.has(account)) return true
    if (!isCurrentStarknetAccount(account)) return false

    // The extension can change senders without delivering an accountsChanged event.
    const [selected] = await account.requestAccounts(true)
    return !!selected && BigInt(selected) === BigInt(address) && isCurrentStarknetAccount(account)
}

export function registerWallet(account: WalletAccount, buildWallet: (address: string) => Wallet) {
    builders.set(account, buildWallet)
}

export function observeWalletProvider(provider: Provider) {
    const existing = observedProviders.get(provider)
    if (existing) return existing

    const events = { revision: 0, pending: 0, cleanup }

    const accountsChanged = (accounts?: string[]) => {
        events.revision++
        const current = connectedWallet(provider)
        if (!current?.metadata?.connectorId) return
        const address = accounts?.[0]
        if (!address) {
            useStarknetStore.getState().removeConnector(current.metadata.connectorId)
            return
        }
        if (BigInt(address) === BigInt(current.address)) return
        const build = builders.get(current.metadata.starknetAccount)
        if (build) useStarknetStore.getState().connectWallet(build(address))
    }
    const networkChanged: NetworkHandler = chainId => {
        events.revision++
        const current = connectedWallet(provider)
        if (!chainId || !current?.metadata?.connectorId) return

        // The connection and its RPC endpoint are bound to the configured source chain.
        const expected = toStarknetChainHex(current.chainId)
        if (expected && toStarknetChainHex(chainId) !== expected) {
            useStarknetStore.getState().removeConnector(current.metadata.connectorId)
            return
        }
        current.metadata.starknetAccount.provider.channel.setChainId(chainId)
    }
    provider.on('accountsChanged', accountsChanged)
    provider.on('networkChanged', networkChanged)
    observedProviders.set(provider, events)

    // Older extensions without off keep one pair of listeners. They look up the
    // current wallet on every event and never retain a retired SDK account.
    const unsubscribe = typeof provider.off === 'function' ? useStarknetStore.subscribe(cleanup) : undefined
    function cleanup() {
        if (!unsubscribe || events.pending || connectedWallet(provider)) return
        unsubscribe()
        observedProviders.delete(provider)
        provider.off('accountsChanged', accountsChanged)
        provider.off('networkChanged', networkChanged)
    }
    return events
}
