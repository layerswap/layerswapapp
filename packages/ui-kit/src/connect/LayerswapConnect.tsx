"use client"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type Dispatch, type MouseEvent, type MutableRefObject, type ReactNode, type RefObject, type SetStateAction } from "react"
import clsx from "clsx"
import { setApiVersion } from "@layerswap/utils"
import { PROVIDER_HYDRATION_TIMEOUT_MS, WalletProvidersRoot, useProvidersConnectReady, useWallet, useWalletProviderSnapshots, useWalletProvidersReady } from "@layerswap/wallet-core"
import type { WalletProvider, WalletProviderDescriptor, WalletWrapper } from "@layerswap/wallet-core/types"
import type { Wallet, WidgetConfig } from "@layerswap/widget-types"
import { WalletModalProvider, useConnectModal } from "../wallet-modal/WalletModalProvider"
import { ConnectorsList } from "../wallet-modal/ConnectorsList"
import { WalletListAdaptersProvider, useWalletListAdapters, type WalletListAdapters } from "../lib/adapters"
import { PortalContainerProvider, type PortalContainers } from "../lib/portal"
import LayerSwapLogoSmall from "../icons/LayerSwapLogoSmall"
import { ResponsiveModal } from "../modal/ResponsiveModal"
import { VaulDrawer } from "../modal/vaul-drawer/VaulDrawer"
import { themeCssVariables } from "../theme/themeVariables"
import { providersForChains, type ConnectChain } from "./chains"
import { connectStore, useConnectOwnership, type LayerswapConnectActions } from "./connectStore"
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

type PendingOpen = MutableRefObject<((wallet: Wallet | undefined) => void) | undefined>

function takePendingOpen(pendingOpen: PendingOpen) {
    const resolve = pendingOpen.current
    pendingOpen.current = undefined
    return resolve
}

export const LayerswapConnect = forwardRef<LayerswapConnectHandle, LayerswapConnectProps>(function LayerswapConnect(props, ref) {
    const { version, theme, appName } = props
    // The wallet stores underneath are global to the page, so only one instance renders.
    // Claimed in an effect, so nothing renders on the server or during hydration either.
    const owns = useConnectOwnership()

    // Adapters key their snapshots by the networks array reference.
    const chainsKey = useMemo(() => JSON.stringify(props.chains, (_, value) => typeof value === "bigint" ? `${value}n` : value), [props.chains])
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const chains = useMemo(() => props.chains, [chainsKey])
    const walletProviders = useMemo(() => providersForChains(props.walletProviders, chains), [props.walletProviders, chains])

    const themeCss = useMemo(() => `:root {${themeCssVariables(theme)}}`, [theme])
    // Kept above the provider wrappers: a lazy provider that adds one remounts everything below them.
    const [accountOpen, setAccountOpen] = useState(false)
    const reportedWallets = useRef<Map<string, Wallet>>(new Map())
    const pendingOpen = useRef<PendingOpen['current']>(undefined)
    useEffect(() => () => { takePendingOpen(pendingOpen)?.(undefined) }, [])

    if (!owns) return null

    // Wallet providers read the environment while they are created, so set it during render.
    // Always set, so an omitted version doesn't inherit an earlier mount's.
    setApiVersion(version ?? "mainnet")

    return (
        // The scope class also carries the page-body styles; keep them off the host page, as LayerswapProvider does.
        <div className="layerswap-styles" style={SCOPE_RESET}>
            <style>{themeCss}</style>
            <WalletProvidersRoot networks={chains} walletProviders={walletProviders} appName={appName} shell={WalletModalProvider}>
                <ConnectAdapters chains={chains}>
                    <ConnectRoot {...props} chains={chains} ref={ref} accountOpen={accountOpen} setAccountOpen={setAccountOpen} reportedWallets={reportedWallets} pendingOpen={pendingOpen} />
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
    pendingOpen: PendingOpen
}

const ConnectRoot = forwardRef<LayerswapConnectHandle, ConnectRootProps>(function ConnectRoot(props, ref) {
    const { mode, chains, open: openProp, onOpenChange, onConnect, onDisconnect, onWalletsChange, container, accountOpen, setAccountOpen, reportedWallets, pendingOpen } = props
    const flow = useConnectModal()
    const drawerTriggerRef = useRef<HTMLButtonElement>(null)
    const { providers } = useWallet(chains)
    const snapshots = useWalletProviderSnapshots()
    const wallets = useMemo(() => snapshots.flatMap(p => p.connectedWallets ?? []), [snapshots])
    // The registry is empty until providers publish, on mount and after a wrapper remounts it.
    const ready = useWalletProvidersReady()
    const providersConnectReady = useProvidersConnectReady()

    const surfaceOpen = mode === "inline" ? flow.open : (flow.open || accountOpen)
    const view: ConnectView = flow.open || wallets.length === 0 ? "connect" : "account"

    const closeAll = useCallback(() => {
        takePendingOpen(pendingOpen)?.(undefined)
        flow.cancel()
        setAccountOpen(false)
    }, [flow.cancel, pendingOpen, setAccountOpen])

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
    useLayoutEffect(() => {
        if (appliedMode.current === mode) return
        appliedMode.current = mode
        if (mode === "inline") takePendingOpen(pendingOpen)?.(undefined)
        flow.cancel()
        setAccountOpen(false)
        flow.setPresentation(mode === "inline" ? "inline" : "modal")
    }, [mode])

    // Inline mode keeps the connect flow open whenever nothing is connected.
    useEffect(() => {
        if (!ready || mode !== "inline" || wallets.length > 0 || flow.open) return
        flow.setPresentation("inline")
        flow.setOpen(true)
    }, [ready, mode, wallets.length, flow.open])

    const { shown, open, requestOpen, requestClose } = useOpenState({
        openProp: mode === "inline" ? undefined : openProp,
        ready: providersConnectReady || wallets.length > 0,
        surfaceOpen,
        openSurface,
        closeAll,
        connect: flow.connect,
        onOpenChange,
        pendingOpen,
    })
    useWalletCallbacks(reportedWallets, ready, wallets, onConnect, onDisconnect, onWalletsChange)

    const actions = useMemo<LayerswapConnectActions>(() => ({
        open,
        close: requestClose,
        disconnect,
    }), [open, requestClose, disconnect])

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
    const connectors = <ConnectorsList providers={providers} onFinish={flow.onFinish} bleedScrollbar={false} brandMark={<LayerSwapLogoSmall className="w-11 h-auto" />} />

    if (mode === "inline") {
        return (
            <ConnectPanelView frameId="layerswap-connect" header={header} onBack={onBack} transitionKey={transitionKey}>
                <ConnectBodyView view={view} wallets={wallets} connectors={connectors} />
            </ConnectPanelView>
        )
    }

    if (mode === "modal") {
        return (
            <ResponsiveModal
                open={shown}
                onOpenChange={(next) => next ? requestOpen() : requestClose()}
                trigger={<ConnectTrigger wallets={wallets} />}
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
            <ConnectTrigger ref={drawerTriggerRef} wallets={wallets} onOpen={requestOpen} aria-haspopup="dialog" aria-expanded={shown} />
            <ConnectDrawer
                open={shown}
                onOpen={requestOpen}
                onClose={requestClose}
                container={container}
                triggerRef={drawerTriggerRef}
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

function ConnectDrawer({ open, onOpen, onClose, container, triggerRef, fullHeight, header, children }: {
    open: boolean
    /** The wallet picker opens full height; the connected wallets size to their content. */
    fullHeight: boolean
    onOpen: () => void
    onClose: () => void
    container?: HTMLElement | null
    triggerRef: RefObject<HTMLButtonElement | null>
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
                modalId="layerswapConnect"
                header={header}
                modal={!container}
                returnFocusRef={triggerRef}
            >
                <VaulDrawer.Snap openFullHeight={fullHeight} id="item-1" className={fullHeight ? "h-full max-h-[83svh] sm:max-h-full openpicker" : undefined}>
                    {open ? children : null}
                </VaulDrawer.Snap>
            </VaulDrawer>
        </PortalContainerProvider>
    )
}

function useOpenState({ openProp, ready, surfaceOpen, openSurface, closeAll, connect, onOpenChange, pendingOpen }: {
    openProp: boolean | undefined
    ready: boolean
    surfaceOpen: boolean
    openSurface: () => void
    closeAll: () => void
    connect: LayerswapConnectActions['open']
    onOpenChange: LayerswapConnectProps['onOpenChange']
    pendingOpen: PendingOpen
}) {
    const controlledProps = useRef({ openProp, onOpenChange })
    const appliedOpen = useRef<boolean | undefined>(undefined)
    const [waitExpired, setWaitExpired] = useState(false)
    const [awaitingRestore, setAwaitingRestore] = useState(openProp === true)
    const canShow = !awaitingRestore || ready || surfaceOpen || waitExpired

    useEffect(() => {
        if (openProp !== true || canShow) setAwaitingRestore(false)
    }, [openProp, canShow])

    useEffect(() => {
        if (openProp !== true) {
            if (waitExpired) setWaitExpired(false)
            return
        }
        if (canShow) return
        // A provider that stays unready must not prevent the picker from opening.
        const timeout = setTimeout(() => setWaitExpired(true), PROVIDER_HYDRATION_TIMEOUT_MS)
        return () => clearTimeout(timeout)
    }, [openProp, canShow, waitExpired])

    useLayoutEffect(() => {
        controlledProps.current = { openProp, onOpenChange }
    }, [openProp, onOpenChange])

    const reported = useRef(surfaceOpen)
    // Set while a close we reported hasn't reached `open` yet.
    const closeRequested = useRef(false)
    // An `open()` made in that window ignores the stale close when it arrives.
    const keepOpen = useRef(false)

    const open = useCallback(() => {
        takePendingOpen(pendingOpen)?.(undefined)
        const { openProp, onOpenChange } = controlledProps.current
        if (openProp !== false) {
            if (closeRequested.current) keepOpen.current = true
            return connect()
        }

        return new Promise<Wallet | undefined>(resolve => {
            pendingOpen.current = resolve
            onOpenChange?.(true)
        })
    }, [connect, pendingOpen])

    // Apply host changes once. A flow that finishes can then request a close.
    useLayoutEffect(() => {
        if (openProp === undefined) {
            appliedOpen.current = undefined
            return
        }
        if (appliedOpen.current === openProp) return
        closeRequested.current = false
        if (!openProp && keepOpen.current) {
            keepOpen.current = false
            appliedOpen.current = false
            if (surfaceOpen) {
                reported.current = true
                onOpenChange?.(true)
            }
            return
        }
        if (openProp) {
            const pending = takePendingOpen(pendingOpen)
            if (pending) {
                appliedOpen.current = true
                void connect().then(pending)
                return
            }
            if (!canShow) return
        }
        appliedOpen.current = openProp
        if (openProp === surfaceOpen) return
        if (openProp) openSurface()
        else closeAll()
    }, [openProp, canShow, surfaceOpen, pendingOpen, connect, openSurface, closeAll, onOpenChange])

    useEffect(() => {
        if (reported.current === surfaceOpen) return
        reported.current = surfaceOpen
        const { openProp, onOpenChange } = controlledProps.current
        if (surfaceOpen) closeRequested.current = false
        else keepOpen.current = false
        if (surfaceOpen === openProp) return
        if (openProp === true) closeRequested.current = true
        onOpenChange?.(surfaceOpen)
    }, [surfaceOpen])

    const requestOpen = useCallback(() => {
        const { openProp, onOpenChange } = controlledProps.current
        if (openProp !== undefined) onOpenChange?.(true)
        else openSurface()
    }, [openSurface])
    const requestClose = useCallback(() => {
        const { openProp, onOpenChange } = controlledProps.current
        if (openProp !== undefined) {
            takePendingOpen(pendingOpen)?.(undefined)
            keepOpen.current = false
            onOpenChange?.(false)
        } else closeAll()
    }, [closeAll, pendingOpen])

    return { shown: openProp === undefined ? surfaceOpen : (openProp || keepOpen.current) && canShow, open, requestOpen, requestClose }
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
