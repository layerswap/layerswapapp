import { NetworkType, getNetworkRpcUrls, type InternalConnector, type Wallet, type LayerswapNetwork } from '@layerswap/widget-types';
import type { WalletConnectionProvider, WalletConnectionService } from "@layerswap/wallet-core/types";
import { createNetworkNamesGate, networkNamesOfType, walletIconResolver } from "@layerswap/wallet-core";
import type { constants, WalletAccount as StarknetWalletAccount } from 'starknet-rpc'
import type { Connector } from '@starknet-react/core'
import { name as PROVIDER_NAME, id as PROVIDER_ID, READY_X_CONNECTOR_ID } from '../constants'
import { resolveStarknetWalletIcon } from '../utils'
import { starknetConnectorManager, type StarknetConnection } from './starknetConnectorManager'
import { useStarknetStore } from './starknetStore'

const connectorsConfigs = [
    {
        id: 'braavos',
        name: 'Braavos',
        installLink: 'https://chromewebstore.google.com/detail/braavos-starknet-wallet/jnlgamecbpmbajjfhmmmlhejkemejdma',
    },
    {
        id: READY_X_CONNECTOR_ID,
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

type ResolveStarknetWalletProps = {
    name: string
    connector: Connector
    network: StarknetNetwork | undefined
    disconnectWallets: (address: string) => Promise<void>
    withdrawalSupportedNetworks: string[]
    autofillSupportedNetworks?: string[]
    asSourceSupportedNetworks?: string[]
}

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

export async function resolveStarknetWallet(props: ResolveStarknetWalletProps): Promise<StarknetConnection | null> {
    const { name, connector, network, disconnectWallets, withdrawalSupportedNetworks, autofillSupportedNetworks, asSourceSupportedNetworks } = props
    const cleanups: (() => void)[] = []
    const unsubscribe = () => cleanups.splice(0).forEach(remove => remove())
    try {
        const walletChain = network?.chainId
        assertSecureRpcUrl(network?.rpcUrl)
        const { RpcProvider, WalletAccount, wallet } = await import('starknet-rpc')
        const rpcProvider = await RpcProvider.create({
            nodeUrl: network!.rpcUrl,
            // Ready X applies its own signing cap to the unbuffered estimate.
            resourceBoundsOverhead: connector.id === READY_X_CONNECTOR_ID ? false : undefined,
        })

        const walletProvider = (connector as any).wallet
        const configuredName = connectorsConfigs.find(c => c.id === connector.id)?.name
        const connectorName = configuredName ?? connector.name
        const [address] = await wallet.requestAccounts(walletProvider, true)
        if (!address) return null

        // The connection owns both subscriptions. SDK accounts cache their Cairo
        // version and must stay bound to the sender they were created for.
        const sdkProvider = Object.create(walletProvider, { on: { value: () => {} } })
        function createAccount(address: string) {
            const account = new WalletAccount({ provider: rpcProvider, walletProvider: sdkProvider, address })
            account.walletProvider = walletProvider
            return account
        }
        let account = createAccount(address)
        cleanups.push(() => { account.address = '' })
        function subscribe<T>(event: string, listener: (value: T) => void) {
            walletProvider.on(event, listener)
            cleanups.push(() => walletProvider.off?.(event, listener))
        }
        subscribe('accountsChanged', (accounts: string[]) => {
            const nextAddress = accounts?.[0]
            if (!account.address || (nextAddress && BigInt(nextAddress) === BigInt(account.address))) return
            const previous = account
            previous.address = ''
            if (nextAddress) account = createAccount(nextAddress)
            useStarknetStore.getState().updateAccount(connector.id, previous, nextAddress ? buildWallet(account) : undefined)
            if (!nextAddress) unsubscribe()
        })
        subscribe('networkChanged', (chainId: constants.StarknetChainId) => {
            if (account.address && chainId) rpcProvider.channel.setChainId(chainId)
        })

        function buildWallet(account: StarknetWalletAccount): Wallet {
            const { address } = account
            return {
                id: connectorName,
                displayName: `${connectorName} - Starknet`,
                version: getWalletVersion(walletProvider),
                address,
                addresses: [address],
                chainId: walletChain || '',
                icon: walletIconResolver(address, resolveStarknetWalletIcon({ icon: connector.icon })),
                providerName: name,
                metadata: {
                    connectorId: connector.id,
                    starknetAccount: account,
                },
                isActive: true,
                withdrawalSupportedNetworks,
                disconnect: () => disconnectWallets(address),
                networkIcon: network?.icon,
                autofillSupportedNetworks,
                asSourceSupportedNetworks,
            }
        }

        return { wallet: buildWallet(account), unsubscribe }
    } catch (e) {
        unsubscribe()
        console.warn(`Failed to initialize wallet for ${connector.name}:`, e)
        return null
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

function toStarknetChainHex(chainId: string | null | undefined): string | undefined {
    if (!chainId) return undefined
    if (chainId.startsWith('0x') || chainId.startsWith('0X')) return chainId.toLowerCase()
    let hex = ''
    for (let i = 0; i < chainId.length; i++) {
        hex += chainId.charCodeAt(i).toString(16).padStart(2, '0')
    }
    return `0x${hex}`
}

export class StarknetConnectionService<Network extends LayerswapNetwork = LayerswapNetwork> implements WalletConnectionService<never, Network> {
    private readonly _releaseConnections = starknetConnectorManager.retain()
    private _disposed = false
    private _networks: Network[] = []
    private readonly _networksChanged = createNetworkNamesGate()
    private _restoreTimer: number | undefined
    private _restoringStoredWallets = false
    private _restoreAttempts = 0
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
            return typeof (connector as any).available !== 'function'
                || Boolean((connector as any).available())
        } catch {
            return false
        }
    }

    private hasPendingStoredWallets(): boolean {
        const state = useStarknetStore.getState()
        const connectedAddresses = new Set(state.connectedWallets.map(wallet => wallet.address.toLowerCase()))
        return Object.values(state.starknetAccounts || {}).some(address =>
            !connectedAddresses.has(address.toLowerCase()),
        )
    }

    /**
     * Drops persisted Starknet accounts that we've repeatedly failed to
     * resolve back to a connected wallet (e.g. the user switched accounts in
     * the wallet, or the stored connector is no longer available). Without
     * this they would stay "pending" forever and keep the retry loop alive.
     */
    private clearStalePendingWallets(): void {
        const state = useStarknetStore.getState()
        const connectedAddresses = new Set(state.connectedWallets.map(wallet => wallet.address.toLowerCase()))
        const stale = Object.values(state.starknetAccounts || {}).filter(
            address => !connectedAddresses.has(address.toLowerCase()),
        )
        for (const address of stale) state.removeAccount(address)
    }

    requestStoredWalletHydration(): void {
        if (typeof window === 'undefined' || this._restoreTimer || this._restoringStoredWallets) return

        // Fresh trigger (e.g. networks just changed): allow a new bounded run.
        this._restoreAttempts = 0

        const attemptHydration = async (): Promise<void> => {
            this._restoreTimer = undefined
            // Unconditional re-entrancy guard at the top: if a hydration is already
            // in flight (e.g. a fresh setNetworks() scheduled another run), bail so
            // we never run two hydrateStoredWallets() concurrently and duplicate entries.
            if (this._restoringStoredWallets) return
            if (this._disposed || !this.hasPendingStoredWallets()) {
                this._restoreAttempts = 0
                return
            }

            if (this.getStarknetNetwork()) {
                this._restoringStoredWallets = true
                try {
                    await this.hydrateStoredWallets()
                } finally {
                    this._restoringStoredWallets = false
                }
            }

            if (this._disposed || !this.hasPendingStoredWallets()) {
                this._restoreAttempts = 0
                return
            }

            // Still pending after this attempt. Bound the retry so a stale or
            // unresolvable persisted account can't wake the page every 500ms
            // for its entire lifetime. After the cap, drop the stale entries.
            this._restoreAttempts += 1
            if (this._restoreAttempts >= this._maxRestoreAttempts) {
                this.clearStalePendingWallets()
                this._restoreAttempts = 0
                return
            }

            this._restoreTimer = window.setTimeout(() => {
                void attemptHydration()
            }, 500)
        }

        this._restoreTimer = window.setTimeout(() => {
            void attemptHydration()
        }, 0)
    }

    dispose(): void {
        if (this._disposed) return
        this._disposed = true
        if (this._restoreTimer) {
            window.clearTimeout(this._restoreTimer)
            this._restoreTimer = undefined
        }
        this._restoringStoredWallets = false
        this._releaseConnections()
    }

    getAvailableConnectors(): InternalConnector[] {
        const connectors = useStarknetStore.getState().connectors
        return connectors.map(connector => {
            const config = connectorsConfigs.find(c => c.id === connector.id)
            const displayName = config?.name ?? connector.name
            const realConnector = starknetConnectorManager.getConnector(connector.id)
            let isInjectedAndAvailable = false
            try {
                isInjectedAndAvailable = !!config
                    && typeof (realConnector as any)?.available === 'function'
                    && (realConnector as any).available()
            } catch {
                isInjectedAndAvailable = false
            }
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

    async disconnectWallets(connectorId?: string, address?: string): Promise<void> {
        try {
            if (connectorId) starknetConnectorManager.forgetConnection(connectorId)
            await starknetConnectorManager.disconnectAll()
            if (address) useStarknetStore.getState().removeAccount(address)
        } catch (e) {
            // Disconnect is best-effort — log but do not rethrow.
            const msg = e instanceof Error ? e.message : String(e)
            console.error(`[Starknet] Failed to disconnect wallet: ${msg}`)
        }
    }

    private resolveWallet(connector: Connector, network: StarknetNetwork) {
        const supportedNetworks = this.getSupportedNetworks()
        return resolveStarknetWallet({
            name: PROVIDER_NAME,
            connector,
            network,
            disconnectWallets: address => this.disconnectWallets(connector.id, address),
            withdrawalSupportedNetworks: supportedNetworks,
            autofillSupportedNetworks: supportedNetworks,
            asSourceSupportedNetworks: supportedNetworks,
        })
    }

    async connectWallet({ connector }: { connector: InternalConnector }): Promise<Wallet | undefined> {
        const starknetConnector = starknetConnectorManager.getConnector(connector.id)
        if (!starknetConnector) throw new Error('Connector not found')

        let result = await starknetConnector.connect({})

        const starknetNetwork = this.getStarknetNetwork()
        if (!starknetNetwork) throw new Error('Starknet network not found')

        const walletChain = `0x${result?.chainId?.toString(16)}`
        const expectedChain = toStarknetChainHex(String(starknetNetwork.chainId ?? ''))
        const wrongChain = !!expectedChain && walletChain !== expectedChain
        const networkDisplayName = starknetNetwork.displayName || starknetNetwork.id

        if (result?.account && wrongChain) {
            const wallet = (starknetConnector as any)?._wallet || (starknetConnector as any)?.wallet
            if (wallet?.request) {
                try {
                    await wallet.request({
                        type: 'wallet_switchStarknetChain',
                        params: { chainId: expectedChain },
                    })
                    result = await starknetConnector.connect({})
                } catch (switchError) {
                    console.log('Chain switch failed:', switchError)
                    await this.disconnectWallets(connector.id, result?.account)
                    throw new Error(`Failed to switch network. Please switch manually to ${networkDisplayName} in your wallet.`)
                }
            } else {
                await this.disconnectWallets(connector.id, result?.account)
                throw new Error(`Please switch the network in your wallet to ${networkDisplayName} and connect again.`)
            }
        }

        if (!result?.account) return undefined

        const store = useStarknetStore.getState()
        const connection = await this.resolveWallet(starknetConnector, starknetNetwork)

        if (this._disposed) {
            connection?.unsubscribe()
            return undefined
        }
        if (connection) {
            const resolvedWallet = connection.wallet
            store.addAccount(starknetConnector.id, resolvedWallet.address)
            starknetConnectorManager.acceptConnection(starknetConnector.id, connection)
            store.setActiveWallet(resolvedWallet.address)
            return resolvedWallet
        }
        store.addAccount(starknetConnector.id, result.account)
        return undefined
    }

    async switchAccount(_wallet: Wallet, address: string): Promise<void> {
        useStarknetStore.getState().setActiveWallet(address)
    }

    async hydrateStoredWallets(): Promise<void> {
        const store = useStarknetStore.getState()
        const starknetAccounts = store.starknetAccounts || {}
        if (Object.keys(starknetAccounts).length === 0) return

        const starknetNetwork = this.getStarknetNetwork()
        if (!starknetNetwork) return
        const connectors = starknetConnectorManager.getConnectors()

        for (const connector of connectors) {
            const address = starknetAccounts[connector.id]
            if (!address || !this.connectorIsAvailable(connector)) continue
            const connection = await this.resolveWallet(connector, starknetNetwork)
            const current = useStarknetStore.getState()
            if (!connection) continue
            if (this._disposed || current.starknetAccounts?.[connector.id] !== address) {
                connection.unsubscribe()
                continue
            }
            const wallet = connection.wallet
            if (wallet.address !== address) {
                current.addAccount(connector.id, wallet.address)
                if (current.activeWalletAddress === address) current.setActiveWallet(wallet.address)
            }
            starknetConnectorManager.acceptConnection(connector.id, connection)
        }
    }

    buildProvider(): WalletConnectionProvider {
        const { connectedWallets, activeWalletAddress } = useStarknetStore.getState()
        const activeWallet = connectedWallets.find(wallet => wallet.address === activeWalletAddress)

        return {
            connectWallet: this.connectWallet.bind(this),
            switchAccount: this.switchAccount.bind(this),

            connectedWallets,
            activeWallet,
            withdrawalSupportedNetworks: this.getSupportedNetworks(),
            autofillSupportedNetworks: this.getSupportedNetworks(),
            asSourceSupportedNetworks: this.getSupportedNetworks(),
            availableConnectors: this.getAvailableConnectors(),
            name: PROVIDER_NAME,
            id: PROVIDER_ID,
            providerIcon: this.getProviderIcon(),
            ready: useStarknetStore.getState().ready,
        }
    }

    private getSupportedNetworks(): string[] {
        return networkNamesOfType(this._networks, NetworkType.Starknet)
    }
}
