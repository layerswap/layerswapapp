import { useTranslation } from "../lib/localization"
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react"
import { ChevronLeft } from "lucide-react"
import type { Wallet } from "@layerswap/widget-types"
import { WidgetFrame } from "../panel/WidgetFrame"
import { PanelLayoutView } from "../panel/PanelLayoutView"
import { PanelHeaderView } from "../panel/PanelHeaderView"
import IconButton from "../buttons/IconButton"
import { ConnectWalletCtaView, ConnectedWalletsTriggerView } from "../buttons/WalletsTriggerViews"
import WalletsList from "../wallet-modal/WalletsList"
import { InlineConnectorsFrame } from "../wallet-modal/InlineConnectorsList"

/** The connect panel's two screens: connecting a wallet, and the connected wallets. */
export type ConnectView = "connect" | "account"

export type ConnectHeader = { title: string, canGoBack: boolean }

/** Title and back availability, shared by the live component and previews. */
export function connectHeader({ view, ecosystem, subView, canReturnToAccount }: {
    view: ConnectView
    /** The multichain ecosystem picker is showing. */
    ecosystem: boolean
    /** A connector or ecosystem is selected. */
    subView: boolean
    /** Back from the wallet list returns to the connected wallets. */
    canReturnToAccount: boolean
}): ConnectHeader {
    if (view === "account") return { title: "Connected wallets", canGoBack: false }
    return {
        title: ecosystem ? "Select ecosystem" : "Connect wallet",
        canGoBack: subView || canReturnToAccount,
    }
}

/** Animates the panel height only when the screen changes. */
export const connectTransitionKey = (view: string, ecosystem: boolean, connector: boolean) =>
    `${view}:${ecosystem ? "eco" : ""}:${connector ? "conn" : ""}`

/** The connect panel card: header, divider, and the animated body. */
export function ConnectPanelView({ frameId, header, onBack, showClose, onClose, transitionKey, children }: {
    frameId: string
    header: ConnectHeader
    onBack?: () => void
    showClose?: boolean
    onClose?: () => void
    transitionKey: string
    children: ReactNode
}) {
    const t = useTranslation()
    return (
        <WidgetFrame fitHeight id={frameId}>
            <PanelLayoutView
                header={<PanelHeaderView title={t(header.title)} canGoBack={header.canGoBack} onBack={onBack} showClose={showClose} onClose={onClose} />}
                transitionKey={transitionKey}
            >
                {children}
            </PanelLayoutView>
        </WidgetFrame>
    )
}

/** The panel body: one connect screen, or the connected wallets. */
export function ConnectBodyView({ view, wallets, connectors, fill }: {
    view: ConnectView
    wallets: Wallet[]
    connectors: ReactNode
    /** Fill the surrounding drawer instead of the fixed inline height. */
    fill?: boolean
}) {
    if (view === "account") return <WalletsList wallets={wallets} />
    if (fill) {
        return (
            <div className="flex flex-col gap-3 h-full">
                <div className="flex-1 min-h-0">{connectors}</div>
            </div>
        )
    }
    return <InlineConnectorsFrame>{connectors}</InlineConnectorsFrame>
}

/** The drawer header: back button and title, as in Layerswap's connect drawer. */
export function ConnectDrawerHeaderView({ header, onBack }: { header: ConnectHeader, onBack?: () => void }) {
    const t = useTranslation()
    return (
        <div className="flex items-center gap-1">
            {header.canGoBack ? (
                <div className="sm:-ml-2 ml-0">
                    <IconButton onClick={onBack} aria-label={t("Back")} icon={<ChevronLeft className="h-6 w-6" />} />
                </div>
            ) : null}
            {header.title ? <p>{t(header.title)}</p> : null}
        </div>
    )
}

type ConnectTriggerViewProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    wallets: Wallet[]
    /** Display label for the first wallet's address. */
    label?: string
}

/**
 * "Connect a wallet" while disconnected, the connected wallets otherwise.
 * Forwards its ref and props so modal and sheet triggers can attach to it.
 */
export const ConnectTriggerView = forwardRef<HTMLButtonElement, ConnectTriggerViewProps>(function ConnectTriggerView({ wallets, label, ...buttonProps }, ref) {
    if (wallets.length > 0) {
        return <ConnectedWalletsTriggerView {...buttonProps} ref={ref} wallets={wallets} label={label} inlineIcon />
    }
    return (
        <button {...buttonProps} ref={ref} type="button" className="w-full">
            <ConnectWalletCtaView inlineIcon />
        </button>
    )
})
