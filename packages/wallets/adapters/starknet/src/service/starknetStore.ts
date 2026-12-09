import { type Wallet } from '@layerswap/widget-types';
import type { WalletAccount } from 'starknet-rpc'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { browserOnlyMiddleware } from '@layerswap/utils/common'

type StarknetAccountMap = { [key: string]: string }

export type StarknetConnectorSnapshot = {
    id: string
    name: string
    icon: string
}

interface StarknetStoreState {
    connectedWallets: Wallet[]
    connectWallet: (wallet: Wallet) => void
    updateAccount: (connectorId: string, account: WalletAccount, next: Wallet | undefined) => void
    starknetAccounts?: StarknetAccountMap
    addAccount: (connectorId: string, l1Address: string) => void
    removeAccount: (address: string) => void
    activeWalletAddress?: string
    setActiveWallet: (address: string) => void

    connectors: readonly StarknetConnectorSnapshot[]
    ready: boolean
    _setConnectors: (connectors: readonly StarknetConnectorSnapshot[]) => void
}

export const useStarknetStore = create<StarknetStoreState>()(
    browserOnlyMiddleware(persist)(
        (set) => ({
            connectedWallets: [],
            setActiveWallet: (address) => set({ activeWalletAddress: address }),
            addAccount: (connectorId, l1Address) =>
                set((state) => ({
                    starknetAccounts: {
                        ...state.starknetAccounts,
                        [connectorId]: l1Address,
                    },
                })),
            removeAccount: (address) =>
                set((state) => {
                    const updatedAccounts = Object.entries(state.starknetAccounts || {}).reduce(
                        (acc, [key, value]) => {
                            if (value.toLowerCase() !== address.toLowerCase()) {
                                acc[key] = value
                            }
                            return acc
                        },
                        {} as StarknetAccountMap,
                    )

                    const updatedWallets = state.connectedWallets.filter(
                        (w) => w.address.toLowerCase() !== address.toLowerCase(),
                    )

                    let newActiveAddress: string | undefined = state.activeWalletAddress
                    if (state.activeWalletAddress?.toLowerCase() === address.toLowerCase()) {
                        newActiveAddress = updatedWallets.length > 0 ? updatedWallets[0].address : undefined
                    }
                    return {
                        starknetAccounts: updatedAccounts,
                        connectedWallets: updatedWallets,
                        activeWalletAddress: newActiveAddress,
                    }
                }),
            updateAccount: (connectorId, account, next) => set(state => {
                const previous = state.connectedWallets.find(wallet => wallet.metadata?.starknetAccount === account)
                if (!previous || previous.address === next?.address) return state
                const connectedWallets = next
                    ? state.connectedWallets.map(wallet => wallet === previous ? next : wallet)
                    : state.connectedWallets.filter(wallet => wallet !== previous)
                const starknetAccounts = { ...state.starknetAccounts }
                if (next) starknetAccounts[connectorId] = next.address
                else delete starknetAccounts[connectorId]
                const activeWalletAddress = state.activeWalletAddress === previous.address
                    ? next?.address ?? connectedWallets[0]?.address : state.activeWalletAddress
                return { connectedWallets, starknetAccounts, activeWalletAddress }
            }),
            connectWallet: (wallet) => set((state) => {
                const previous = state.connectedWallets.find(w => w.id === wallet.id && w.providerName === wallet.providerName)
                if (previous === wallet) {
                    return state
                }
                // Each injected connector exposes one selected Starknet account.
                const otherWallets = state.connectedWallets.filter(w => w !== previous)
                return { connectedWallets: [...otherWallets, wallet] }
            }),

            connectors: [],
            ready: false,
            _setConnectors: (connectors) => set({ connectors, ready: connectors.length > 0 }),
        }),
        {
            name: 'ls-starknet-accounts',
            storage: createJSONStorage(() => window.localStorage),
            partialize: (state) => ({
                starknetAccounts: state.starknetAccounts,
                activeWalletAddress: state.activeWalletAddress,
            }),
        },
    ),
)
