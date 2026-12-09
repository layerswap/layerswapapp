import type { createEVMClient } from '@metamask/connect-evm'
import { ChainNotConfiguredError, createConnector, extractRpcUrls } from '@wagmi/core'
import { getAddress, numberToHex, type AddEthereumChainParameter } from 'viem'
import { ensureEvmChain } from '../service/ensureEvmChain'

type Client = Awaited<ReturnType<typeof createEVMClient>>
type MetaMaskConnectParameters = Pick<Parameters<typeof createEVMClient>[0], 'dapp'>

/**
 * MetaMask Connect's public EIP-1193/lifecycle API adapted to Wagmi 2.
 * SDK initialization restores the session before authorization is inspected.
 * No SDK internals, provider cache mutations, or Wagmi 3 APIs are used.
 */
export function metaMaskConnect(parameters: MetaMaskConnectParameters) {
    return createConnector<ReturnType<Client['getProvider']>>((config) => {
        let clientPromise: Promise<Client> | undefined
        let authorizationSession = {}
        const getClient = (): Promise<Client> => {
            if (!clientPromise) {
                clientPromise = import('@metamask/connect-evm')
                    .then(({ createEVMClient }) => createEVMClient({
                        ...parameters,
                        skipAutoAnnounce: true,
                        api: {
                            supportedNetworks: Object.fromEntries(config.chains.map(chain => [
                                numberToHex(chain.id),
                                extractRpcUrls({ chain, transports: config.transports })[0],
                            ])),
                        },
                        eventHandlers: {
                            accountsChanged: accounts => connector.onAccountsChanged(accounts),
                            chainChanged: chainId => connector.onChainChanged(chainId),
                            connect: ({ accounts, chainId }) => {
                                if (accounts.length) config.emitter.emit('connect', {
                                    accounts: accounts.map(address => getAddress(address)),
                                    chainId: Number(chainId),
                                })
                            },
                            disconnect: () => connector.onDisconnect(),
                            displayUri: uri => config.emitter.emit('message', { type: 'display_uri', data: uri }),
                        },
                    }))
                    .catch(error => {
                        // A failed import/initialization must not poison subsequent connects.
                        clientPromise = undefined
                        throw error
                    })
            }
            return clientPromise
        }

        const connector = {
            // Preserve the ID used by wallet selection, icons and persisted Wagmi state.
            id: 'metaMaskSDK',
            name: 'MetaMask',
            type: 'metaMask',
            rdns: ['io.metamask', 'io.metamask.mobile'],
            getAuthorizationSession: () => authorizationSession,
            async connect({ chainId, isReconnecting }: { chainId?: number; isReconnecting?: boolean } = {}) {
                if (chainId && !config.chains.some(chain => chain.id === chainId)) throw new ChainNotConfiguredError()
                const client = await getClient()
                let accounts = client.accounts.map(address => getAddress(address))
                if (!isReconnecting) {
                    const chainIds = chainId
                        ? [chainId, ...config.chains.filter(chain => chain.id !== chainId).map(chain => chain.id)]
                        : config.chains.map(chain => chain.id)
                    const result = await client.connect({ chainIds: chainIds.map(id => numberToHex(id)) })
                    accounts = result.accounts.map(address => getAddress(address))
                }
                if (!accounts.length) throw new Error('MetaMask session is no longer connected')
                if (chainId && await connector.getChainId() !== chainId) await connector.switchChain({ chainId })
                return { accounts, chainId: await connector.getChainId() }
            },
            async disconnect() {
                if (!clientPromise) return
                const client = await clientPromise
                // A rejected renewal marks the SDK disconnected but can leave accounts authorized.
                if (client.status !== 'disconnected' || client.accounts.length > 0) {
                    await client.disconnect()
                }
                authorizationSession = {}
            },
            async getAccounts() {
                return (await getClient()).accounts.map(address => getAddress(address))
            },
            async getChainId() {
                const chainId = Number((await getClient()).getChainId())
                if (!Number.isSafeInteger(chainId) || chainId <= 0) throw new Error('MetaMask has no selected network')
                return chainId
            },
            async getProvider() {
                return (await getClient()).getProvider()
            },
            async reauthorize({ chainId, account }: { chainId: number; account: `0x${string}` }) {
                if (!config.chains.some(chain => chain.id === chainId)) throw new ChainNotConfiguredError()
                const session = authorizationSession
                const client = await getClient()
                const { getPlatformType, PlatformType } = await import('@metamask/connect-multichain')
                if (session !== authorizationSession) {
                    throw Object.assign(new Error('The MetaMask session changed. Please try again.'), { code: 4900 })
                }
                const platform = getPlatformType()
                if (platform === PlatformType.MobileWeb || platform === PlatformType.ReactNative) {
                    // Connect Multichain 1.2.0 drops forceRequest on mobile deep links.
                    await connector.disconnect()
                    throw Object.assign(new Error('Reconnect MetaMask to renew wallet permissions'), { code: 4900 })
                }
                // Switching the selected chain does not renew a restored CAIP-25
                // session's permissions. Request the target scope explicitly.
                const result = await client.connect({
                    chainIds: [numberToHex(chainId)],
                    account,
                    forceRequest: true,
                })
                if (Number(result.chainId) !== chainId) {
                    throw Object.assign(new Error(`MetaMask did not authorize chain ${chainId}`), { code: 4100 })
                }
                if (!result.accounts.some(address => address.toLowerCase() === account.toLowerCase())) {
                    throw Object.assign(new Error('Reconnect the selected MetaMask account before trying again'), { code: 4100 })
                }
                await connector.switchChain({ chainId })
            },
            async isAuthorized() {
                try { return (await connector.getAccounts()).length > 0 } catch { return false }
            },
            async switchChain({ chainId, addEthereumChainParameter }: {
                chainId: number
                addEthereumChainParameter?: Partial<AddEthereumChainParameter>
            }) {
                const chain = config.chains.find(chain => chain.id === chainId)
                if (!chain) throw new ChainNotConfiguredError()
                await ensureEvmChain({
                    chain,
                    addEthereumChainParameter,
                    getProvider: connector.getProvider,
                    onReady: () => connector.onChainChanged(numberToHex(chain.id)),
                })
                return chain
            },
            onAccountsChanged(accounts: string[]) {
                if (!accounts.length) connector.onDisconnect()
                else config.emitter.emit('change', { accounts: accounts.map(address => getAddress(address)) })
            },
            onChainChanged(chainId: string) {
                config.emitter.emit('change', { chainId: Number(chainId) })
            },
            onDisconnect() {
                authorizationSession = {}
                config.emitter.emit('disconnect')
            },
        }
        return connector
    })
}
