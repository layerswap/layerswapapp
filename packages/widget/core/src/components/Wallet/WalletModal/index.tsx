"use client";
import { type Wallet } from '@layerswap/widget-types';
import { Context, createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState, } from "react"
import * as UiKit from "@layerswap/ui-kit/internal"
import type { WalletConnectionProvider } from "@layerswap/wallet-core/types";
import { widgetTelemetry } from '@/lib/widgetTelemetry';

export type { WalletModalConnector } from "@layerswap/wallet-core/types"
export type { ModalWalletProvider, ConnectPresentation } from "@layerswap/ui-kit/internal"

type ConnectOptions = {
    title?: string
    bottomContent?: ReactNode
}

type ConnectModalContextType = Omit<ReturnType<typeof UiKit.useConnectModal>, 'connect'> & {
    connect: (provider?: WalletConnectionProvider, options?: ConnectOptions) => Promise<Wallet | undefined>
    title: string | undefined
    bottomContent: ReactNode
}

const ConnectModalContext = createContext<ConnectModalContextType | null>(null)

export function WalletModalProvider({ children }: { children: ReactNode }) {
    return (
        <UiKit.WalletModalProvider>
            <WalletModalShell>{children}</WalletModalShell>
        </UiKit.WalletModalProvider>
    )
}

// Widget-only presentation options and telemetry on top of the shared ui-kit connect flow.
function WalletModalShell({ children }: { children: ReactNode }) {
    const flow = UiKit.useConnectModal()
    const { connect: connectFlow, open } = flow
    const [title, setTitle] = useState<string>();
    const [bottomContent, setBottomContent] = useState<ReactNode>(null);

    const connect = useCallback(async (
        provider?: WalletConnectionProvider,
        options: ConnectOptions = {},
    ) => {
        setTitle(options.title)
        setBottomContent(options.bottomContent ?? null)
        const finishTelemetry = widgetTelemetry.beginOperation('wallet_connection', { timing_kind: 'user_wait_included' })
        try {
            const wallet = await connectFlow(provider)
            finishTelemetry(wallet ? 'succeeded' : 'cancelled')
            return wallet
        } catch (error) {
            finishTelemetry('failed')
            throw error
        }
    }, [connectFlow])

    useEffect(() => {
        if (open) return
        setTitle(undefined)
        setBottomContent(null)
    }, [open])

    const value = useMemo<ConnectModalContextType>(() => ({
        ...flow,
        title,
        bottomContent,
        connect,
    }), [flow, connect, title, bottomContent])

    return <ConnectModalContext.Provider value={value}>{children}</ConnectModalContext.Provider>
}

export function useConnectModal() {
    const context = useContext(ConnectModalContext as Context<ConnectModalContextType>)
    if (!context) throw new Error("useConnectModal must be used within a ConnectModalProvider")
    return context
}
