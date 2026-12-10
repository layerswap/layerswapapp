import { type Wallet } from '@layerswap/widget-types';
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
    starknetAccounts?: StarknetAccountMap
    addAccount: (connectorId: string, l1Address: string) => void
    removeAccount: (address: string, connectorId?: string) => void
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
            removeAccount: (address, connectorId) => set(state => {
                const matchesAddress = (value: string) => value.toLowerCase() === address.toLowerCase()
                const starknetAccounts = Object.fromEntries(Object.entries(state.starknetAccounts ?? {})
                    .filter(([id, value]) => connectorId ? id !== connectorId : !matchesAddress(value)))
                const connectedWallets = state.connectedWallets.filter(wallet =>
                    connectorId ? wallet.metadata?.connectorId !== connectorId : !matchesAddress(wallet.address))
                const activeWalletAddress = state.activeWalletAddress && matchesAddress(state.activeWalletAddress)
                    && !connectedWallets.some(wallet => matchesAddress(wallet.address))
                    ? connectedWallets[0]?.address : state.activeWalletAddress
                return { connectedWallets, starknetAccounts, activeWalletAddress }
            }),
            connectWallet: (wallet) => set(state => {
                const connectorId = wallet.metadata?.connectorId
                const previous = state.connectedWallets.find(other => connectorId
                    ? other.metadata?.connectorId === connectorId
                    : other.providerName === wallet.providerName && other.id === wallet.id)
                if (previous === wallet) return state
                const connectedWallets = previous
                    ? state.connectedWallets.map(other => other === previous ? wallet : other)
                    : [...state.connectedWallets, wallet]
                if (!connectorId) return { connectedWallets }
                const oldAddress = state.starknetAccounts?.[connectorId]
                const activeWalletAddress = oldAddress && oldAddress === state.activeWalletAddress ? wallet.address : state.activeWalletAddress
                return { connectedWallets, activeWalletAddress, starknetAccounts: { ...state.starknetAccounts, [connectorId]: wallet.address } }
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
