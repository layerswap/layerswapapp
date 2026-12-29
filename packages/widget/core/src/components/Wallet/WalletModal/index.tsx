"use client";
import { type Wallet } from '@layerswap/widget-types';
import { Context, createContext, type ReactNode, useCallback, useContext, useMemo } from "react"
import * as UiKit from "@layerswap/ui-kit/internal"
import type { WalletConnectionProvider } from "@layerswap/wallet-core/types";
import { widgetTelemetry } from '@/lib/widgetTelemetry';

export type { WalletModalConnector } from "@layerswap/wallet-core/types"
export type { ModalWalletProvider, ConnectPresentation } from "@layerswap/ui-kit/internal"

type ConnectModalContextType = Omit<ReturnType<typeof UiKit.useConnectModal>, 'connect'> & {
    connect: (provider?: WalletConnectionProvider) => Promise<Wallet | undefined>
}

const ConnectModalContext = createContext<ConnectModalContextType | null>(null)

export function WalletModalProvider({ children }: { children: ReactNode }) {
    return (
        <UiKit.WalletModalProvider>
            <WalletModalShell>{children}</WalletModalShell>
        </UiKit.WalletModalProvider>
    )
}

// Widget-only telemetry on top of the shared ui-kit connect flow.
function WalletModalShell({ children }: { children: ReactNode }) {
    const flow = UiKit.useConnectModal()
    const { connect: connectFlow } = flow

    const connect = useCallback(async (provider?: WalletConnectionProvider) => {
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

    const value = useMemo<ConnectModalContextType>(() => ({ ...flow, connect }), [flow, connect])

    return <ConnectModalContext.Provider value={value}>{children}</ConnectModalContext.Provider>
}

export function useConnectModal() {
    const context = useContext(ConnectModalContext as Context<ConnectModalContextType>)
    if (!context) throw new Error("useConnectModal must be used within a ConnectModalProvider")
    return context
}
