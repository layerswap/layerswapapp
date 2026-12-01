"use client"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ButtonHTMLAttributes, type Dispatch, type MouseEvent, type MutableRefObject, type ReactNode, type SetStateAction } from "react"
import clsx from "clsx"
import { setApiVersion } from "@layerswap/utils"
import { WalletProvidersRoot, useWallet, useWalletProviderSnapshots, useWalletProvidersReady } from "@layerswap/wallet-core"
import type { WalletProvider, WalletProviderDescriptor, WalletWrapper } from "@layerswap/wallet-core/types"
import { NetworkType, type Wallet, type WidgetConfig } from "@layerswap/widget-types"
import { WalletModalProvider, useConnectModal } from "../wallet-modal/WalletModalProvider"
import { ConnectorsList } from "../wallet-modal/ConnectorsList"
import { WalletListAdaptersProvider, useWalletListAdapters, type WalletListAdapters } from "../lib/adapters"
import { PortalContainerProvider, type PortalContainers } from "../lib/portal"
import LayerSwapLogoSmall from "../icons/LayerSwapLogoSmall"
import { ResponsiveModal } from "../modal/ResponsiveModal"
import { VaulDrawer } from "../modal/vaul-drawer/VaulDrawer"
import { themeCssVariables } from "../theme/themeVariables"
import { useHydrated } from "../lib/useHydrated"
import type { ConnectChain } from "./chains"
import { connectStore, type LayerswapConnectActions } from "./connectStore"
import { ConnectBodyView, ConnectDrawerHeaderView, ConnectPanelView, ConnectTriggerView, connectHeader, connectTransitionKey, type ConnectView } from "./ConnectViews"

export type LayerswapConnectMode = "modal" | "drawer" | "inline"

export type LayerswapConnectProps = Pick<WidgetConfig, "version" | "theme"> & {
    /** `modal` and `drawer` render a button that opens the flow; `inline` renders it in place. */
    mode: LayerswapConnectMode
    /** The chains to connect wallets on. */
    chains: ConnectChain[]
    /** Wallet providers, e.g. `getDefaultProviders()` from `@layerswap/wallets`. */
    walletProviders: (WalletProvider | WalletWrapper | WalletProviderDescriptor)[]
    appName?: string
    onConnect?: (wallet: Wallet) => void
    onDisconnect?: (wallet: Wallet) => void
    onWalletsChange?: (wallets: Wallet[]) => void
    /** Modal and drawer modes: controlled open state. */
    open?: boolean
    onOpenChange?: (open: boolean) => void
    /** Drawer mode: the element the drawer slides up inside. Defaults to the page. */
    container?: HTMLElement | null
}

export type LayerswapConnectHandle = LayerswapConnectActions

const SCOPE_RESET = { backgroundColor: 'transparent', overflow: 'visible' } as const

// The wallet stores underneath are global to the page, so only one instance
// may be live; a second one renders nothing instead of sharing them.
let liveInstances = 0

export const LayerswapConnect = forwardRef<LayerswapConnectHandle, LayerswapConnectProps>(function LayerswapConnect(props, ref) {
    const { version, theme, chains, walletProviders, appName } = props
    const [duplicate, setDuplicate] = useState(false)

    useEffect(() => {
        liveInstances++
        if (liveInstances > 1) {
            console.error('[layerswap/connect] Only one <LayerswapConnect> can be mounted per page; this instance will not render.')
            setDuplicate(true)
        }
        return () => { liveInstances-- }
    }, [])

    useEffect(() => {
        const hasEvmProvider = walletProviders.some(p => p.id === 'evm')
        const hasEvmChain = chains.some(c => c.type === NetworkType.EVM)
        if (hasEvmProvider && !hasEvmChain) {
            console.warn('[layerswap/connect] EVM wallets need at least one EVM chain in `chains`, unless the EVM provider was created with your own wagmi config.')
        }
    }, [])

    // Wallet providers read the environment while they are created, so set it during render.
    // Always set, so an omitted version doesn't inherit an earlier mount's.
    setApiVersion(version ?? "mainnet")

    const themeCss = useMemo(() => `:root {${themeCssVariables(theme)}}`, [theme])
    // Kept above the provider wrappers: a lazy provider that adds one remounts everything below them.
    const [accountOpen, setAccountOpen] = useState(false)
    const reportedWallets = useRef<Map<string, Wallet>>(new Map())
    useEffect(() => () => connectStore.reset(), [])
    // Wallet state only exists in the browser, so render nothing on the server and during hydration.
    const hydrated = useHydrated()

    if (duplicate || !hydrated) return null

    return (
        // The scope class also carries the page-body styles; keep them off the host page, as LayerswapProvider does.
        <div className="layerswap-styles" style={SCOPE_RESET}>
            <style>{themeCss}</style>
            <WalletProvidersRoot networks={chains} walletProviders={walletProviders} appName={appName} shell={WalletModalProvider}>
                <ConnectAdapters chains={chains}>
                    <ConnectRoot {...props} ref={ref} accountOpen={accountOpen} setAccountOpen={setAccountOpen} reportedWallets={reportedWallets} />
                </ConnectAdapters>
            </WalletProvidersRoot>
        </div>
    )
})

function ConnectAdapters({ chains, children }: { chains: ConnectChain[], children: ReactNode }) {
    const { connect } = useConnectModal()
    const adapters = useMemo<Partial<WalletListAdapters>>(() => ({
        networks: chains,
        connect: (provider) => connect(provider),
    }), [chains, connect])
    return <WalletListAdaptersProvider adapters={adapters}>{children}</WalletListAdaptersProvider>
}

type ConnectRootProps = LayerswapConnectProps & {
    accountOpen: boolean
    setAccountOpen: Dispatch<SetStateAction<boolean>>
    reportedWallets: MutableRefObject<Map<string, Wallet>>
}

const ConnectRoot = forwardRef<LayerswapConnectHandle, ConnectRootProps>(function ConnectRoot(props, ref) {
    const { mode, chains, open: openProp, onOpenChange, onConnect, onDisconnect, onWalletsChange, container, accountOpen, setAccountOpen, reportedWallets } = props
    const flow = useConnectModal()
    const { providers } = useWallet(chains)
    const snapshots = useWalletProviderSnapshots()
    const wallets = useMemo(() => snapshots.flatMap(p => p.connectedWallets ?? []), [snapshots])
    // The registry is empty until providers publish, on mount and after a wrapper remounts it.
    const ready = useWalletProvidersReady()

    const surfaceOpen = mode === "inline" ? flow.open : (flow.open || accountOpen)
    const view: ConnectView = flow.open || wallets.length === 0 ? "connect" : "account"

    const closeAll = useCallback(() => {
        flow.cancel()
        setAccountOpen(false)
    }, [flow.cancel])

    const openSurface = useCallback(() => {
        if (wallets.length > 0) setAccountOpen(true)
        else void flow.connect()
    }, [wallets.length, flow.connect])

    const disconnect = useCallback(async (wallet?: Wallet) => {
        if (wallet) {
            await wallet.disconnect?.()
            return
        }
        // Some providers (Starknet) only disconnect wallet by wallet.
        await Promise.allSettled(snapshots.map(p => p.disconnectWallets
            ? p.disconnectWallets()
            : Promise.allSettled((p.connectedWallets ?? []).map(w => w.disconnect?.()))))
    }, [snapshots])

    // Switching modes starts closed, so the flow inline mode keeps open doesn't pop up as a modal.
    const appliedMode = useRef(mode)
    useEffect(() => {
        if (appliedMode.current === mode) return
        appliedMode.current = mode
        closeAll()
        flow.setPresentation(mode === "inline" ? "inline" : "modal")
    }, [mode])

    // Inline mode keeps the connect flow open whenever nothing is connected.
    useEffect(() => {
        if (!ready || mode !== "inline" || wallets.length > 0 || flow.open) return
        flow.setPresentation("inline")
        flow.setOpen(true)
    }, [ready, mode, wallets.length, flow.open])

    const { shown, requestOpen, requestClose } = useOpenState(mode === "inline" ? undefined : openProp, surfaceOpen, openSurface, closeAll, onOpenChange)
    useWalletCallbacks(reportedWallets, ready, wallets, onConnect, onDisconnect, onWalletsChange)

    const actions = useMemo<LayerswapConnectActions>(() => ({
        open: () => flow.connect(),
        close: closeAll,
        disconnect,
    }), [flow.connect, closeAll, disconnect])

    useImperativeHandle(ref, () => actions, [actions])
    useEffect(() => {
        if (!ready) return
        connectStore.set({ wallets, isOpen: shown, isMounted: true, ...actions })
    }, [ready, wallets, shown, actions])

    const ecosystem = !!flow.selectedMultiChainConnector && !flow.selectedConnector
    const subView = !!(flow.selectedConnector || flow.selectedMultiChainConnector)
    const header = connectHeader({
        view,
        ecosystem,
        subView,
        canReturnToAccount: wallets.length > 0 && (mode === "inline" || accountOpen),
    })
    const onBack = subView ? flow.goBack : flow.cancel
    const transitionKey = connectTransitionKey(view, !!flow.selectedMultiChainConnector, !!flow.selectedConnector)
    const connectors = <ConnectorsList providers={providers} onFinish={flow.onFinish} brandMark={<LayerSwapLogoSmall className="w-11 h-auto" />} />

    if (mode === "inline") {
        return (
            <ConnectPanelView frameId="layerswap-connect" header={header} onBack={onBack} transitionKey={transitionKey}>
                <ConnectBodyView view={view} wallets={wallets} connectors={connectors} />
            </ConnectPanelView>
        )
    }

    const trigger = <ConnectTrigger wallets={wallets} onOpen={mode === "drawer" ? requestOpen : undefined} />

    if (mode === "modal") {
        return (
            <ResponsiveModal
                open={shown}
                onOpenChange={(next) => next ? requestOpen() : requestClose()}
                trigger={trigger}
                title={header.title}
                closeOnOutsideClick
            >
                <ConnectPanelView frameId="layerswap-connect" header={header} onBack={onBack} showClose onClose={requestClose} transitionKey={transitionKey}>
                    <ConnectBodyView view={view} wallets={wallets} connectors={connectors} />
                </ConnectPanelView>
            </ResponsiveModal>
        )
    }

    return (
        <>
            {trigger}
            <ConnectDrawer
                open={shown}
                onOpen={requestOpen}
                onClose={requestClose}
                container={container}
                fullHeight={view === "connect"}
                header={<ConnectDrawerHeaderView header={header} onBack={onBack} />}
            >
                <ConnectBodyView view={view} wallets={wallets} connectors={connectors} fill />
            </ConnectDrawer>
        </>
    )
})

type ConnectTriggerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    wallets: Wallet[]
    onOpen?: () => void
}

// Modal and sheet triggers inject their own click handler and ref, so both are forwarded.
const ConnectTrigger = forwardRef<HTMLButtonElement, ConnectTriggerProps>(function ConnectTrigger({ wallets, onOpen, onClick, ...buttonProps }, ref) {
    const { useAddressLabel } = useWalletListAdapters()
    const wallet = wallets[0]
    const { labeled } = useAddressLabel(wallet?.address, null, wallet?.providerName)
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        onOpen?.()
    }
    return <ConnectTriggerView {...buttonProps} ref={ref} wallets={wallets} label={labeled} onClick={handleClick} />
})

function ConnectDrawer({ open, onOpen, onClose, container, fullHeight, header, children }: {
    open: boolean
    /** The wallet picker opens full height; the connected wallets size to their content. */
    fullHeight: boolean
    onOpen: () => void
    onClose: () => void
    container?: HTMLElement | null
    header: ReactNode
    children: ReactNode
}) {
    // Without a host container the drawer slides up from the bottom of the viewport.
    const [viewport, setViewport] = useState<HTMLElement | null>(null)
    const containers = useMemo<PortalContainers>(() => ({
        getContainer: () => container ?? viewport,
    }), [container, viewport])

    const setShow: Dispatch<SetStateAction<boolean>> = (value) => {
        const next = typeof value === "function" ? value(open) : value
        if (next) onOpen()
        else onClose()
    }

    return (
        <PortalContainerProvider value={containers}>
            {!container && <div ref={setViewport} className={clsx("fixed inset-0 z-50", !open && "pointer-events-none")} />}
            <VaulDrawer
                show={open}
                setShow={setShow}
                onClose={onClose}
                modalId="layerswapConnect"
                header={header}
            >
                <VaulDrawer.Snap openFullHeight={fullHeight} id="item-1" className={fullHeight ? "h-full max-h-[83svh] sm:max-h-full openpicker" : undefined}>
                    {open ? children : null}
                </VaulDrawer.Snap>
            </VaulDrawer>
        </PortalContainerProvider>
    )
}

// Controlled: the surface shows `open`, user requests only call `onOpenChange`,
// and changes the flow makes itself (closing after a connect) are reported.
function useOpenState(
    openProp: boolean | undefined,
    surfaceOpen: boolean,
    openSurface: () => void,
    closeAll: () => void,
    onOpenChange: ((open: boolean) => void) | undefined,
) {
    const controlled = openProp !== undefined

    useEffect(() => {
        if (!controlled || openProp === surfaceOpen) return
        if (openProp) openSurface()
        else closeAll()
    }, [openProp])

    const reported = useRef(surfaceOpen)
    useEffect(() => {
        if (reported.current === surfaceOpen) return
        reported.current = surfaceOpen
        if (!controlled || surfaceOpen !== openProp) onOpenChange?.(surfaceOpen)
    }, [surfaceOpen])

    const requestOpen = useCallback(() => controlled ? onOpenChange?.(true) : openSurface(), [controlled, onOpenChange, openSurface])
    const requestClose = useCallback(() => controlled ? onOpenChange?.(false) : closeAll(), [controlled, onOpenChange, closeAll])

    return { shown: controlled ? openProp : surfaceOpen, requestOpen, requestClose }
}

// providerName is per ecosystem (every EVM wallet is "EVM"), so the connector tells same-address wallets apart.
const walletId = (wallet: Wallet) => `${wallet.providerName}:${wallet.internalId ?? wallet.id}:${wallet.address}`

function useWalletCallbacks(
    previous: MutableRefObject<Map<string, Wallet>>,
    ready: boolean,
    wallets: Wallet[],
    onConnect: ((wallet: Wallet) => void) | undefined,
    onDisconnect: ((wallet: Wallet) => void) | undefined,
    onWalletsChange: ((wallets: Wallet[]) => void) | undefined,
) {
    const callbacks = useRef({ onConnect, onDisconnect, onWalletsChange })
    callbacks.current = { onConnect, onDisconnect, onWalletsChange }

    useEffect(() => {
        if (!ready) return
        const next = new Map(wallets.map(w => [walletId(w), w]))
        const before = previous.current
        let changed = next.size !== before.size
        for (const [id, wallet] of next) {
            if (!before.has(id)) {
                changed = true
                callbacks.current.onConnect?.(wallet)
            }
        }
        for (const [id, wallet] of before) {
            if (!next.has(id)) callbacks.current.onDisconnect?.(wallet)
        }
        previous.current = next
        if (changed) callbacks.current.onWalletsChange?.(wallets)
    }, [ready, wallets])
}
