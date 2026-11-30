import { useSyncExternalStore } from "react"
import type { Wallet } from "@layerswap/widget-types"

export type LayerswapConnectActions = {
    /** Opens the connect flow; resolves with the connected wallet, or `undefined` when cancelled. */
    open: () => Promise<Wallet | undefined>
    /** Closes the modal or drawer, cancelling a pending connection. */
    close: () => void
    /** Disconnects one wallet, or every connected wallet when omitted. */
    disconnect: (wallet?: Wallet) => Promise<void>
}

export type LayerswapConnectState = LayerswapConnectActions & {
    /** All connected wallets, across every chain. */
    wallets: Wallet[]
    isOpen: boolean
    /** Whether a `<LayerswapConnect>` is mounted on the page. */
    isMounted: boolean
}

const unmountedActions: LayerswapConnectActions = {
    open: async () => {
        console.warn('[layerswap/connect] open() was called while no <LayerswapConnect> is mounted.')
        return undefined
    },
    close: () => { },
    disconnect: async () => { },
}

const INITIAL: LayerswapConnectState = { wallets: [], isOpen: false, isMounted: false, ...unmountedActions }

let state: LayerswapConnectState = INITIAL
const listeners = new Set<() => void>()

/**
 * Page-level mirror of the mounted `<LayerswapConnect>`, so hosts can read and
 * drive it from anywhere. Safe because only one instance can be live per page.
 */
export const connectStore = {
    getState: () => state,
    set(next: Partial<LayerswapConnectState>) {
        state = { ...state, ...next }
        listeners.forEach(listener => listener())
    },
    reset() {
        state = INITIAL
        listeners.forEach(listener => listener())
    },
    subscribe(listener: () => void) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
    },
}

/** Connected wallets, open state and actions of the mounted `<LayerswapConnect>`. */
export function useLayerswapConnect(): LayerswapConnectState {
    return useSyncExternalStore(connectStore.subscribe, connectStore.getState, () => INITIAL)
}
