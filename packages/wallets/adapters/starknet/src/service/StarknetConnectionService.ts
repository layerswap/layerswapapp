import { NetworkType, getNetworkRpcUrls, type InternalConnector, type Wallet, type LayerswapNetwork } from '@layerswap/widget-types';
import type { WalletConnectionProvider, WalletConnectionService } from "@layerswap/wallet-core/types";
import { createNetworkNamesGate, networkNamesOfType, walletIconResolver } from "@layerswap/wallet-core";
import type { Connector } from '@starknet-react/core'
import { name as PROVIDER_NAME, id as PROVIDER_ID } from '../constants'
import { resolveStarknetWalletIcon } from '../utils'
import { starknetConnectorManager } from './starknetConnectorManager'
import { useStarknetStore } from './starknetStore'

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

const walletBuilders = new WeakMap<object, (address: string) => Wallet>()

function handleAccountsChanged(connectorId: string, walletProvider: object, accounts: string[] | undefined) {
    const { connectedWallets, connectWallet, removeAccount } = useStarknetStore.getState()
    const current = connectedWallets.find(w => w.metadata?.connectorId === connectorId)
    const address = accounts?.[0]
    if (!current) return
    if (!address) removeAccount(current.address)
    else if (BigInt(address) !== BigInt(current.address)) connectWallet(walletBuilders.get(walletProvider)!(address))
}

export async function resolveStarknetWallet(props: ResolveStarknetWalletProps): Promise<Wallet | null> {
    const { name, connector, network, disconnectWallets, withdrawalSupportedNetworks, autofillSupportedNetworks, asSourceSupportedNetworks } = props
    try {
        const walletChain = network?.chainId
        assertSecureRpcUrl(network?.rpcUrl)
        const { RpcProvider, WalletAccount, wallet } = await import('starknet-rpc')
        const rpcProvider = await RpcProvider.create({ nodeUrl: network!.rpcUrl, resourceBoundsOverhead: false })

        const walletProvider = (connector as any).wallet
        const [account] = await wallet.requestAccounts(walletProvider, true)
        if (!account) return null

        const configuredName = connectorsConfigs.find(c => c.id === connector.id)?.name
        const connectorName = configuredName ?? connector.name

        const buildWallet = (address: string): Wallet => ({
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
                starknetAccount: new WalletAccount({ provider: rpcProvider, walletProvider, address }),
            },
            isActive: true,
            withdrawalSupportedNetworks,
            disconnect: () => disconnectWallets(address),
            networkIcon: network?.icon,
            autofillSupportedNetworks,
            asSourceSupportedNetworks,
        })

        // Must register before the SDK's listener, which throws on an empty list
        if (!walletBuilders.has(walletProvider)) {
            walletProvider.on('accountsChanged', (accounts?: string[]) => handleAccountsChanged(connector.id, walletProvider, accounts))
        }
        walletBuilders.set(walletProvider, buildWallet)

        return buildWallet(account)
    } catch (e) {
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
            if (!this.hasPendingStoredWallets()) {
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

            if (!this.hasPendingStoredWallets()) {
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
        if (this._restoreTimer) {
            window.clearTimeout(this._restoreTimer)
            this._restoreTimer = undefined
        }
        this._restoringStoredWallets = false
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

    async disconnectWallets(_connectorName?: string, address?: string): Promise<void> {
        try {
            await starknetConnectorManager.disconnectAll()
            if (address) useStarknetStore.getState().removeAccount(address)
        } catch (e) {
            // Disconnect is best-effort — log but do not rethrow.
            const msg = e instanceof Error ? e.message : String(e)
            console.error(`[Starknet] Failed to disconnect wallet: ${msg}`)
        }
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
                    await this.disconnectWallets(connector?.name, result?.account)
                    throw new Error(`Failed to switch network. Please switch manually to ${networkDisplayName} in your wallet.`)
                }
            } else {
                await this.disconnectWallets(connector?.name, result?.account)
                throw new Error(`Please switch the network in your wallet to ${networkDisplayName} and connect again.`)
            }
        }

        if (!result?.account) return undefined

        const store = useStarknetStore.getState()
        const resolvedWallet = await resolveStarknetWallet({
            name: PROVIDER_NAME,
            connector: starknetConnector,
            network: starknetNetwork,
            disconnectWallets: address => this.disconnectWallets(starknetConnector.id, address),
            withdrawalSupportedNetworks: this.getSupportedNetworks(),
            autofillSupportedNetworks: this.getSupportedNetworks(),
            asSourceSupportedNetworks: this.getSupportedNetworks(),
        })

        store.addAccount(starknetConnector.id, result.account)
        if (resolvedWallet) {
            store.connectWallet(resolvedWallet)
            store.setActiveWallet(resolvedWallet.address)
            return resolvedWallet
        }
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
            if (useStarknetStore.getState().connectedWallets.some(w => w.metadata?.connectorId === connector.id)) continue
            const wallet = await resolveStarknetWallet({
                name: PROVIDER_NAME,
                connector,
                network: starknetNetwork,
                disconnectWallets: address => this.disconnectWallets(connector.id, address),
                withdrawalSupportedNetworks: this.getSupportedNetworks(),
                autofillSupportedNetworks: this.getSupportedNetworks(),
                asSourceSupportedNetworks: this.getSupportedNetworks(),
            })
            if (wallet && useStarknetStore.getState().starknetAccounts?.[connector.id] === address) {
                useStarknetStore.getState().connectWallet(wallet)
            }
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
