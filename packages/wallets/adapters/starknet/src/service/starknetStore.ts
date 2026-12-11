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
            connectWallet: (wallet) => set((state) => {
                const connectorId = wallet.metadata?.connectorId
                if (!connectorId) return state
                const isSameConnector = (w: Wallet) => w.metadata?.connectorId === connectorId
                const wasActive = state.activeWalletAddress === state.starknetAccounts?.[connectorId]
                return {
                    connectedWallets: state.connectedWallets.some(isSameConnector)
                        ? state.connectedWallets.map(w => isSameConnector(w) ? wallet : w)
                        : [...state.connectedWallets, wallet],
                    starknetAccounts: { ...state.starknetAccounts, [connectorId]: wallet.address },
                    activeWalletAddress: wasActive ? wallet.address : state.activeWalletAddress,
                }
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
