import { type Wallet } from '@layerswap/widget-types';
import { createContext, type Dispatch, type ReactNode, type SetStateAction, useCallback, useContext, useEffect, useMemo, useState, } from "react"
import { connectModalStore, ensureRegistryBrowseLoaded, useWalletDescriptorLoader } from "@layerswap/wallet-core"
import type { WalletConnectionProvider, WalletModalConnector } from "@layerswap/wallet-core/types";

export type ModalWalletProvider = WalletConnectionProvider & {
    isSelectedFromFilter?: boolean
}

export type ConnectPresentation = "modal" | "inline"

type ConnectModalContextType = {
    selectedProvider: ModalWalletProvider | undefined
    setSelectedProvider: (provider: ModalWalletProvider | undefined) => void
    selectedConnector: WalletModalConnector | undefined
    setSelectedConnector: Dispatch<SetStateAction<WalletModalConnector | undefined>>
    selectedMultiChainConnector: WalletModalConnector | undefined
    setSelectedMultiChainConnector: (connector: WalletModalConnector | undefined) => void
    /** Opens the connect flow and resolves with the connected wallet, or `undefined` when cancelled. */
    connect: (provider?: WalletConnectionProvider) => Promise<Wallet | undefined>
    /** Resolves the pending `connect` with `undefined` and closes. */
    cancel: () => void
    /** Resolves the pending `connect` with `wallet` and closes. */
    onFinish: (wallet?: Wallet) => void
    goBack: () => void
    open: boolean
    setOpen: (open: boolean) => void
    /** `open`, committed after the open/close side effects ran. */
    isWalletModalOpen: boolean
    presentation: ConnectPresentation
    setPresentation: (presentation: ConnectPresentation) => void
}

const ConnectModalContext = createContext<ConnectModalContextType | null>(null)

export function WalletModalProvider({ children }: { children: ReactNode }) {
    const [selectedProvider, setSelectedProvider] = useState<ModalWalletProvider | undefined>()
    const [selectedConnector, setSelectedConnector] = useState<WalletModalConnector | undefined>()
    const [selectedMultiChainConnector, setSelectedMultiChainConnector] = useState<WalletModalConnector | undefined>()
    const [resolveConnection, setResolveConnection] = useState<((wallet: Wallet | undefined) => void) | undefined>()
    const [open, setOpen] = useState(false)
    const [isWalletModalOpen, setIsWalletModalOpen] = useState(false)
    const [presentation, setPresentation] = useState<ConnectPresentation>("modal")
    const { loadAll } = useWalletDescriptorLoader()

    const connect = useCallback((provider?: WalletConnectionProvider) => {
        setPresentation("modal")
        setOpen(true)
        return new Promise<Wallet | undefined>(resolve => {
            setSelectedProvider(provider)
            setResolveConnection(() => resolve)
        })
    }, [])

    const resolve = useCallback((wallet: Wallet | undefined) => {
        setResolveConnection(current => {
            current?.(wallet)
            return undefined
        })
        setSelectedConnector(undefined)
        setSelectedMultiChainConnector(undefined)
        setSelectedProvider(undefined)
        setOpen(false)
    }, [])

    const cancel = useCallback(() => resolve(undefined), [resolve])
    const onFinish = useCallback((wallet?: Wallet) => resolve(wallet), [resolve])

    const goBack = useCallback(() => {
        if (selectedConnector) {
            setSelectedConnector(undefined)
            setSelectedMultiChainConnector(undefined)
            return
        }
        if (selectedMultiChainConnector) setSelectedMultiChainConnector(undefined)
    }, [selectedConnector, selectedMultiChainConnector])

    useEffect(() => {
        if (!open) {
            setSelectedConnector(undefined)
            setSelectedMultiChainConnector(undefined)
            setSelectedProvider(undefined)
            setPresentation("modal")
        }
        setIsWalletModalOpen(open)
        connectModalStore._syncOpen(open)
    }, [open])

    // Opening can beat background preloading, so hydrate any pending
    // descriptors now. Warm registry browsing again after hydration because
    // it creates namespace stores that did not exist when the flow opened.
    useEffect(() => {
        if (!open) return
        ensureRegistryBrowseLoaded()
        void loadAll().then(() => ensureRegistryBrowseLoaded())
    }, [open, loadAll])

    useEffect(() => {
        connectModalStore._syncSelectedConnector(selectedConnector)
    }, [selectedConnector])

    useEffect(() => connectModalStore._registerWriter(connector => {
        setSelectedConnector(connector as WalletModalConnector | undefined)
    }), [])

    const value = useMemo<ConnectModalContextType>(() => ({
        selectedProvider,
        setSelectedProvider,
        selectedConnector,
        setSelectedConnector,
        selectedMultiChainConnector,
        setSelectedMultiChainConnector,
        connect,
        cancel,
        onFinish,
        goBack,
        open,
        setOpen,
        isWalletModalOpen,
        presentation,
        setPresentation,
    }), [cancel, connect, goBack, isWalletModalOpen, onFinish, open, presentation, selectedConnector, selectedMultiChainConnector, selectedProvider])

    return <ConnectModalContext.Provider value={value}>{children}</ConnectModalContext.Provider>
}

export function useConnectModal() {
    const context = useContext(ConnectModalContext)
    if (!context) throw new Error("useConnectModal must be used within WalletModalProvider")
    return context
}
