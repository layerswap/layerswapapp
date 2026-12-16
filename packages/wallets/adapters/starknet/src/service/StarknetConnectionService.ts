import { NetworkType, getNetworkRpcUrls, type InternalConnector, type Wallet, type LayerswapNetwork } from '@layerswap/widget-types';
import type { WalletConnectionProvider, WalletConnectionService } from "@layerswap/wallet-core/types";
import { createNetworkNamesGate, networkNamesOfType, walletIconResolver } from "@layerswap/wallet-core";
import type { Connector } from '@starknet-react/core'
import { name as PROVIDER_NAME, id as PROVIDER_ID } from '../constants'
import { resolveStarknetWalletIcon } from '../utils'
import { starknetConnectorManager } from './starknetConnectorManager'
import { useStarknetStore } from './starknetStore'
import { isCurrentStarknetAccount, observeWalletProvider, registerWallet, toStarknetChainHex } from './starknetWalletEvents'
import type { WalletAccount } from 'starknet-rpc'

const connectorsConfigs = [
    {
        id: 'braavos',
        name: 'Braavos',
        installLink: 'https://chromewebstore.google.com/detail/braavos-starknet-wallet/jnlgamecbpmbajjfhmmmlhejkemejdma',
    },
    {
        id: 'argentX',
        name: 'Ready X',
        installLink: 'https://chromewebstore.google.com/detail/argent-x-starknet-wallet/dlcobpjiigpikoobohmabehhmhfoodbb',
    },
    {
        id: 'keplr',
        name: 'Keplr',
        installLink: 'https://chromewebstore.google.com/detail/keplr/dmkamcknogkgcdfhhbddcghachkejeap',
    },
    {
        id: 'xverse',
        name: 'Xverse Wallet',
        installLink: 'https://chromewebstore.google.com/detail/xverse-bitcoin-crypto-wal/idnnbdplmphpflfnlkomgpfbpcgelopg',
    },
    {
        id: 'okxwallet',
        name: 'OKX Wallet',
        installLink: 'https://chromewebstore.google.com/detail/okx-wallet/mcohilncbfahbmgdjkbpemcciiolgcge',
    },
    {
        id: 'fordefi',
        name: 'Fordefi',
        installLink: 'https://chromewebstore.google.com/detail/fordefi/hcmehenccjdmfbojapcbcofkgdpbnlle',
    },
    {
        id: 'outis',
        name: 'Outis',
        installLink: 'https://chromewebstore.google.com/detail/outis/oihdeooalpdlhnlnpbjehjkmdjkjnpab',
    },
]

type StarknetNetwork = {
    id: string
    displayName: string
    chainId: string | number | null | undefined
    rpcUrl: string | undefined
    icon: string | undefined
}

/**
 * Validate the RPC endpoint before handing it to `RpcProvider`. The signing
 * `WalletAccount` is built on top of this provider, so a non-RPC scheme injected
 * via a compromised settings response (e.g. `javascript:`/`data:`) must never
 * reach it. We require a well-formed secure-transport URL rather than pinning a
 * host allowlist, so legitimate network/infra changes don't break resolution.
 */
function assertSecureRpcUrl(url: string | undefined): asserts url is string {
    if (!url) throw new Error('Missing Starknet RPC node_url')
    let parsed: URL
    try {
        parsed = new URL(url)
    } catch {
        throw new Error(`Invalid Starknet RPC URL: ${url}`)
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'wss:') {
        throw new Error(`Untrusted Starknet RPC protocol: ${parsed.protocol}`)
    }
}

async function disconnectConnector(connector: Connector, address: string): Promise<void> {
    const store = useStarknetStore.getState()
    const current = store.connectedWallets.find(w => w.metadata?.connectorId === connector.id)
    if (current && current.address !== address) return

    store.removeConnector(connector.id)
    try {
        await connector.disconnect()
    } catch (error) {
        console.error('[Starknet] Failed to disconnect wallet:', error instanceof Error ? error.message : String(error))
    }
}

async function connectStarknetWallet(
    connector: Connector,
    network: StarknetNetwork,
    supportedNetworks: string[],
    restoreAddress?: string,
): Promise<Wallet | undefined> {
    let events: ReturnType<typeof observeWalletProvider> | undefined
    try {
        assertSecureRpcUrl(network.rpcUrl)
        const { RpcProvider, WalletAccount, wallet } = await import('starknet-rpc')
        const rpcProvider = await RpcProvider.create({ nodeUrl: network.rpcUrl, resourceBoundsOverhead: false })

        // StarknetKit exposes the extension through a getter on its connectors.
        const { wallet: walletProvider } = connector as Connector & { wallet: WalletAccount['walletProvider'] }
        // Events during either read invalidate the snapshot, even before a wallet is in the store.
        events = observeWalletProvider(walletProvider)
        events.pending++
        const revision = events.revision
        const [account] = await wallet.requestAccounts(walletProvider, true)
        if (!account || events.revision !== revision) return undefined
        const expectedChain = restoreAddress && toStarknetChainHex(network.chainId)
        const restoredChain = expectedChain && await wallet.requestChainId(walletProvider)
        if (events.revision !== revision) return undefined

        // A manual connection or disconnect may have finished during the silent request.
        if (starknetConnectorManager.getConnector(connector.id) !== connector) return undefined
        const store = useStarknetStore.getState()
        if (restoreAddress && (store.starknetAccounts?.[connector.id] !== restoreAddress
            || store.connectedWallets.some(w => w.metadata?.connectorId === connector.id))) {
            return undefined
        }
        if (expectedChain && toStarknetChainHex(restoredChain) !== expectedChain) {
            store.removeConnector(connector.id)
            return undefined
        }

        const configuredName = connectorsConfigs.find(c => c.id === connector.id)?.name
        const connectorName = configuredName ?? connector.name

        const version = getWalletVersion(walletProvider)
        const icon = resolveStarknetWalletIcon({ icon: connector.icon })

        // WalletAccount registers permanent listeners in its constructor. The service
        // owns the extension events so every sender can have a fresh Cairo cache.
        const requestsOnly: WalletAccount['walletProvider'] = {
            id: connector.id, name: connectorName, icon: icon ?? '', version: version ?? '',
            request: walletProvider.request.bind(walletProvider),
            on() {}, off() {},
        }
        function buildWallet(address: string): Wallet {
            const starknetAccount = new WalletAccount({ provider: rpcProvider, walletProvider: requestsOnly, address })
            starknetAccount.walletProvider = walletProvider
            registerWallet(starknetAccount, buildWallet)
            return {
                id: connectorName,
                displayName: `${connectorName} - Starknet`,
                version,
                address,
                addresses: [address],
                chainId: network.chainId ?? '',
                icon: walletIconResolver(address, icon),
                providerName: PROVIDER_NAME,
                metadata: { connectorId: connector.id, starknetAccount },
                isActive: true,
                withdrawalSupportedNetworks: supportedNetworks,
                disconnect: async () => {
                    if (isCurrentStarknetAccount(starknetAccount)) {
                        await disconnectConnector(connector, address)
                    }
                },
                networkIcon: network.icon,
                autofillSupportedNetworks: supportedNetworks,
                asSourceSupportedNetworks: supportedNetworks,
            }
        }

        // Publish synchronously so listener cleanup never sees a half-connected wallet.
        const connected = buildWallet(account)
        store.connectWallet(connected, restoreAddress === undefined)
        return connected
    } catch (e) {
        console.warn(`Failed to initialize wallet for ${connector.name}:`, e)
        return undefined
    } finally {
        if (events) {
            events.pending--
            events.cleanup()
        }
    }
}

/** Optional diagnostics must never make connecting fail or invoke provider accessors. */
function getWalletVersion(provider: unknown): string | undefined {
    try {
        const version = provider && Object.getOwnPropertyDescriptor(provider, 'version')?.value
        return typeof version === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,127}$/.test(version) ? version : undefined
    } catch {
        return undefined
    }
}

export class StarknetConnectionService<Network extends LayerswapNetwork = LayerswapNetwork> implements WalletConnectionService<never, Network> {
    private _networks: Network[] = []
    private readonly _networksChanged = createNetworkNamesGate()
    private _restoreTimer: number | undefined
    private readonly _maxRestoreAttempts = 20

    setNetworks(networks: Network[]): void {
        if (!this._networksChanged(networks)) return
        this._networks = networks
        this.requestStoredWalletHydration()
    }

    getStarknetNetwork(): StarknetNetwork | undefined {
        const network = this._networks.find(item => item.type === NetworkType.Starknet)
        if (!network) return undefined
        return {
            id: network.name,
            displayName: network.display_name,
            chainId: network.chain_id,
            rpcUrl: getNetworkRpcUrls(network)[0],
            icon: network.logo,
        }
    }

    getProviderIcon(): string | undefined {
        return this.getStarknetNetwork()?.icon
    }

    private connectorIsAvailable(connector: Connector): boolean {
        try {
            return typeof connector.available !== 'function' || connector.available()
        } catch {
            return false
        }
    }

    private pendingConnectorIds(): string[] {
        const state = useStarknetStore.getState()
        const connected = new Set(state.connectedWallets.map(wallet => wallet.metadata?.connectorId))
        return Object.keys(state.starknetAccounts ?? {}).filter(id => !connected.has(id))
    }

    requestStoredWalletHydration(): void {
        if (typeof window === 'undefined' || this._restoreTimer !== undefined) return

        let attempts = 0
        const restore = async () => {
            // Keep the timer id until the request settles to prevent overlapping runs.
            const timer = this._restoreTimer
            await this.hydrateStoredWallets()
            if (this._restoreTimer !== timer) return

            this._restoreTimer = undefined
            const pending = this.pendingConnectorIds()
            if (!pending.length) return

            attempts += 1
            if (attempts >= this._maxRestoreAttempts) {
                const store = useStarknetStore.getState()
                for (const id of pending) store.removeConnector(id)
                return
            }
            this._restoreTimer = window.setTimeout(restore, 500)
        }
        this._restoreTimer = window.setTimeout(restore, 0)
    }

    dispose(): void {
        if (this._restoreTimer !== undefined) {
            window.clearTimeout(this._restoreTimer)
            this._restoreTimer = undefined
        }
    }

    getAvailableConnectors(): InternalConnector[] {
        const connectors = useStarknetStore.getState().connectors
        return connectors.map(connector => {
            const config = connectorsConfigs.find(c => c.id === connector.id)
            const displayName = config?.name ?? connector.name
            const realConnector = starknetConnectorManager.getConnector(connector.id)
            const isInjectedAndAvailable = config && realConnector && this.connectorIsAvailable(realConnector)
            return {
                name: displayName,
                id: connector.id,
                icon: resolveStarknetWalletIcon({ icon: connector.icon }),
                type: isInjectedAndAvailable ? 'injected' : 'other',
                installUrl: config?.installLink,
                extensionNotFound: !!config?.installLink && !isInjectedAndAvailable,
                providerName: displayName,
            }
        })
    }

    async connectWallet({ connector }: { connector: InternalConnector }): Promise<Wallet | undefined> {
        const starknetConnector = starknetConnectorManager.getConnector(connector.id)
        if (!starknetConnector) throw new Error('Connector not found')

        let result = await starknetConnector.connect({})

        const starknetNetwork = this.getStarknetNetwork()
        if (!starknetNetwork) throw new Error('Starknet network not found')

        const expectedChain = toStarknetChainHex(starknetNetwork.chainId)
        if (result?.account && expectedChain && toStarknetChainHex(result.chainId) !== expectedChain) {
            const originalAddress = result.account
            try {
                await starknetConnector.request({
                    type: 'wallet_switchStarknetChain',
                    params: { chainId: expectedChain },
                })
                result = await starknetConnector.connect({})
                if (toStarknetChainHex(result?.chainId) !== expectedChain) {
                    throw new Error('Wallet stayed on the wrong network')
                }
            } catch {
                await disconnectConnector(starknetConnector, originalAddress)
                const name = starknetNetwork.displayName || starknetNetwork.id
                throw new Error(`Please switch the network in your wallet to ${name} and connect again.`)
            }
        }

        if (!result?.account) return undefined

        const connected = await connectStarknetWallet(starknetConnector, starknetNetwork, this.getSupportedNetworks())
        if (!connected && starknetConnectorManager.getConnector(connector.id) === starknetConnector) {
            useStarknetStore.getState().addAccount(starknetConnector.id, result.account)
        }
        return connected
    }

    async switchAccount(wallet: Wallet, address: string): Promise<void> {
        useStarknetStore.getState().setActiveWallet(address, wallet.metadata?.connectorId)
    }

    async hydrateStoredWallets(): Promise<void> {
        const network = this.getStarknetNetwork()
        if (!network) return

        const supportedNetworks = this.getSupportedNetworks()
        for (const id of this.pendingConnectorIds()) {
            const connector = starknetConnectorManager.getConnector(id)
            const address = useStarknetStore.getState().starknetAccounts?.[id]
            if (!address || !connector || !this.connectorIsAvailable(connector)) continue
            await connectStarknetWallet(connector, network, supportedNetworks, address)
        }
    }

    buildProvider(): WalletConnectionProvider {
        const { connectedWallets, activeWalletAddress, activeConnectorId, ready } = useStarknetStore.getState()
        const supportedNetworks = this.getSupportedNetworks()
        const activeWallet = connectedWallets.find(wallet => activeConnectorId
            ? wallet.metadata?.connectorId === activeConnectorId
            : wallet.address === activeWalletAddress)

        return {
            connectWallet: this.connectWallet.bind(this),
            switchAccount: this.switchAccount.bind(this),

            connectedWallets,
            activeWallet,
            withdrawalSupportedNetworks: supportedNetworks,
            autofillSupportedNetworks: supportedNetworks,
            asSourceSupportedNetworks: supportedNetworks,
            availableConnectors: this.getAvailableConnectors(),
            name: PROVIDER_NAME,
            id: PROVIDER_ID,
            providerIcon: this.getProviderIcon(),
            ready,
        }
    }

    private getSupportedNetworks(): string[] {
        return networkNamesOfType(this._networks, NetworkType.Starknet)
    }
}
