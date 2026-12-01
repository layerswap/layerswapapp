import { useEffect, useState, useSyncExternalStore } from "react"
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

let owner: symbol | null = null

/**
 * Claims the single per-page slot; `true` once this instance owns it. Rejected
 * instances never hold the slot, and only the owner resets the store on unmount.
 */
export function useConnectOwnership(): boolean {
    const [token] = useState(() => Symbol('LayerswapConnect'))
    const [owns, setOwns] = useState(false)

    useEffect(() => {
        if (owner !== null && owner !== token) {
            console.error('[layerswap/connect] Only one <LayerswapConnect> can be mounted per page; this instance will not render.')
            // Strict Mode replays can hand the slot to another instance mid-replay.
            setOwns(false)
            return
        }
        owner = token
        setOwns(true)
        return () => {
            if (owner !== token) return
            owner = null
            connectStore.reset()
        }
    }, [token])

    return owns
}

/** Connected wallets, open state and actions of the mounted `<LayerswapConnect>`. */
export function useLayerswapConnect(): LayerswapConnectState {
    return useSyncExternalStore(connectStore.subscribe, connectStore.getState, () => INITIAL)
}
