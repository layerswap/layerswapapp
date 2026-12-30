import { useFormikContext } from "formik";
import React, { FC, useEffect, useRef } from "react";
import { Network } from "@layerswap/widget-types";
import { useInitialSettings } from "@/context/settings";
import useWallet from "@/hooks/useWallet";
import { WalletConnectionProvider } from "@layerswap/wallet-core/types"
import { useWalletProvidersReady } from "@/context/walletProviders";
import { useSwapDataState } from "@/context/swap";
import { SwapFormValues } from "../../SwapFormValues";

const depositMethods = [
    {
        id: 'wallet',
        display_name: 'Wallet'
    },
    {
        id: 'deposit_address',
        display_name: 'Deposit address'
    }
]

const DepositMethodComponent: FC = () => {
    const {
        values,
        setFieldValue,
    } = useFormikContext<SwapFormValues>();
    const { depositMethod: defaultDepositMethod } = useInitialSettings()
    const { from, depositMethod, fromAsset, fromExchange } = values
    const { provider } = useWallet(from, 'withdrawal')
    const providersReady = useWalletProvidersReady()
    const { swapModalOpen } = useSwapDataState()
    const name = 'depositMethod'

    const menuItems = from && GenerateDepositMethodMenuItems(from, depositMethods, provider)

    const defaultMethod = menuItems?.find(i => i.id === defaultDepositMethod)
    // Set when deposit_address was forced because the source offered no wallet,
    // so it can be lifted once a wallet becomes available.
    const forcedDepositAddress = useRef(false)

    useEffect(() => {
        if (depositMethod !== 'deposit_address') forcedDepositAddress.current = false
    }, [depositMethod])

    useEffect(() => {
        // Submitting or picking an exchange makes the method explicit.
        if (swapModalOpen || fromExchange) {
            forcedDepositAddress.current = false
            return
        }
        if (!from || !providersReady) return
        const walletAvailable = !!menuItems?.some(i => i.id === 'wallet')
        // A currently-valid selection (e.g. the user's explicit pick in
        // SourceWalletPicker) always wins; the integrator default and the
        // first-item fallback only fill in a missing, invalid or forced value.
        // The effect re-runs on every provider snapshot movement, so
        // re-asserting the default here would silently revert the user's choice.
        const isForced = forcedDepositAddress.current && walletAvailable
        if (menuItems?.find(i => i.id === depositMethod) && !isForced) return
        const nextMethod = defaultMethod ? defaultMethod.id : menuItems?.[0]?.id
        forcedDepositAddress.current = nextMethod === 'deposit_address' && !walletAvailable
        setFieldValue(name, nextMethod, true)
    }, [from, fromAsset, provider, providersReady, swapModalOpen, fromExchange])

    return null
};

type DepositMethod = {
    id: string,
    display_name: string
}

function GenerateDepositMethodMenuItems(network: Network, depositMethods: DepositMethod[], walletProvider?: WalletConnectionProvider): DepositMethod[] {

    if (!walletProvider) {
        return depositMethods.filter(m => m.id === 'deposit_address')
    }

    return depositMethods.filter(m => network?.deposit_methods?.some(dm => dm === m.id))
}

export default DepositMethodComponent
