import { useFormikContext } from "formik";
import React, { FC, useEffect, useRef } from "react";
import { Network } from "@layerswap/widget-types";
import { useInitialSettings } from "@/context/settings";
import useWallet from "@/hooks/useWallet";
import { WalletConnectionProvider } from "@layerswap/wallet-core/types"
import { useWalletProvidersReady } from "@/context/walletProviders";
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

/** Keeps `depositMethod` valid for the selected source. Renders nothing. */
const DepositMethodComponent: FC = () => {
    const {
        values,
        setFieldValue,
    } = useFormikContext<SwapFormValues>();
    const { depositMethod: defaultDepositMethod } = useInitialSettings()
    const { from, depositMethod, fromExchange, fromAsset } = values
    const { provider } = useWallet(from, 'withdrawal')
    const providersReady = useWalletProvidersReady()
    const name = 'depositMethod'

    const menuItems = from && GenerateDepositMethodMenuItems(from, depositMethods, provider)

    const defaultMethod = menuItems?.find(i => i.id === defaultDepositMethod)
    // The source that offered no wallet when deposit_address was forced, so the
    // method can be lifted once a wallet becomes available for that same source.
    const forcedForSource = useRef<string | undefined>(undefined)

    useEffect(() => {
        if (depositMethod !== 'deposit_address') forcedForSource.current = undefined
    }, [depositMethod])

    useEffect(() => {
        if (fromExchange) {
            forcedForSource.current = undefined
            setFieldValue(name, 'deposit_address', true)
            return
        }
        if (!providersReady) return
        const walletAvailable = !!menuItems?.some(i => i.id === 'wallet')
        // The user's explicit pick always wins; the integrator default and the
        // first-item fallback only fill in a missing, invalid or forced value.
        // The effect re-runs on every provider snapshot movement, so
        // re-asserting the default here would silently revert the user's choice.
        const isForced = !!from && forcedForSource.current === from.name && walletAvailable
        // Manual transfers have their own source list, so a source picked there never changes the method.
        if (depositMethod === 'deposit_address' && !isForced) return
        if (menuItems?.find(i => i.id === depositMethod) && !isForced) return
        const nextMethod = defaultMethod ? defaultMethod.id : menuItems?.[0]?.id
        forcedForSource.current = nextMethod === 'deposit_address' && !walletAvailable ? from?.name : undefined
        setFieldValue(name, nextMethod, true)
    }, [from, fromExchange, fromAsset, provider, providersReady])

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
