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
    connectWallet: (wallet: Wallet, activate?: boolean) => void
    starknetAccounts?: StarknetAccountMap
    addAccount: (connectorId: string, l1Address: string) => void
    removeAccount: (address: string) => void
    removeConnector: (connectorId: string) => void
    activeWalletAddress?: string
    activeConnectorId?: string
    setActiveWallet: (address: string, connectorId?: string) => void

    connectors: readonly StarknetConnectorSnapshot[]
    ready: boolean
    _setConnectors: (connectors: readonly StarknetConnectorSnapshot[]) => void
}

function isActiveConnector(state: StarknetStoreState, connectorId: string): boolean {
    if (state.activeConnectorId) return state.activeConnectorId === connectorId
    // Sessions persisted before connector IDs were added only have an address.
    return !!state.activeWalletAddress && state.activeWalletAddress === state.starknetAccounts?.[connectorId]
}

export const useStarknetStore = create<StarknetStoreState>()(
    browserOnlyMiddleware(persist)(
        (set, get) => ({
            connectedWallets: [],
            setActiveWallet: (address, connectorId) => set({ activeWalletAddress: address, activeConnectorId: connectorId }),
            addAccount: (connectorId, l1Address) =>
                set((state) => ({
                    starknetAccounts: {
                        ...state.starknetAccounts,
                        [connectorId]: l1Address,
                    },
                })),
            removeAccount: (address) => {
                const state = get()
                for (const [id, storedAddress] of Object.entries(state.starknetAccounts ?? {})) {
                    if (storedAddress.toLowerCase() === address.toLowerCase()) state.removeConnector(id)
                }
            },
            removeConnector: (connectorId) => set(state => {
                const starknetAccounts = { ...state.starknetAccounts }
                const removedAddress = starknetAccounts[connectorId]
                delete starknetAccounts[connectorId]
                const connectedWallets = state.connectedWallets.filter(w => w.metadata?.connectorId !== connectorId)
                if (!isActiveConnector(state, connectorId)) return { starknetAccounts, connectedWallets }
                const next = connectedWallets.find(w => w.address === removedAddress) ?? connectedWallets[0]
                return {
                    starknetAccounts,
                    connectedWallets,
                    activeWalletAddress: next?.address,
                    activeConnectorId: next?.metadata?.connectorId,
                }
            }),
            connectWallet: (wallet, activate = false) => set((state) => {
                const connectorId = wallet.metadata?.connectorId
                if (!connectorId) return state
                const isSameConnector = (w: Wallet) => w.metadata?.connectorId === connectorId
                const active = activate || isActiveConnector(state, connectorId)
                return {
                    connectedWallets: state.connectedWallets.some(isSameConnector)
                        ? state.connectedWallets.map(w => isSameConnector(w) ? wallet : w)
                        : [...state.connectedWallets, wallet],
                    starknetAccounts: { ...state.starknetAccounts, [connectorId]: wallet.address },
                    activeConnectorId: active ? connectorId : state.activeConnectorId,
                    activeWalletAddress: active ? wallet.address : state.activeWalletAddress,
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
                activeConnectorId: state.activeConnectorId,
            }),
        },
    ),
)
