"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import type { Wallet } from "@layerswap/widget-types"

export type LayerswapConnectActions = {
    /**
     * Opens the connect flow and resolves with the connected wallet, or `undefined` when cancelled.
     * In controlled mode, a request the host hasn't applied waits for `open={true}`.
     * `close()`, another `connect()`, or unmount cancels the waiting request locally.
     */
    connect: () => Promise<Wallet | undefined>
    /** Closes the flow, or requests a close in controlled mode and cancels any request still waiting for the host. */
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
    connect: async () => {
        console.warn('[layerswap/connect] connect() was called while no <LayerswapConnect> is mounted.')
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
        const keys = Object.keys(next) as (keyof LayerswapConnectState)[]
        if (keys.every(key => Object.is(next[key], state[key]))) return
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
