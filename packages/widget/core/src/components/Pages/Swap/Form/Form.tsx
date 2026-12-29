'use client'
import { SwapDataProvider, useSwapDataState, useSwapDataUpdate } from "@/context/swap";
import { FC, useEffect, useRef } from "react";
import { useFormikContext } from "formik";
import NetworkForm from "./NetworkForm";
import DepositAddressForm from "./DepositAddressForm";
import DepositMethodComponent from "./FeeDetails/DepositMethod";
import FormWrapper from "./FormWrapper";
import { SwapFormValues } from "./SwapFormValues";
import { Widget } from "@/components/Widget/Index";
import { ValidationProvider } from "@/context/validationContext";
import { useInitialSettings } from "@/context/settings";
import LayerSwapApiClient from "@/lib/apiClients/layerSwapApiClient";
import useSWR from "swr";
import type { ApiResponse } from "@layerswap/widget-types";
import { Partner } from "@/Models/Partner";
import { useCallbacks } from "@/context/callbackProvider";

export default function Form() {
    const { appName } = useInitialSettings()

    const layerswapApiClient = new LayerSwapApiClient()
    const { data: partnerData } = useSWR<ApiResponse<Partner>>(appName && `/internal/apps?name=${appName}`, layerswapApiClient.fetcher)
    const partner = appName && partnerData?.data?.client_id?.toLowerCase() === (appName as string)?.toLowerCase() ? partnerData?.data : undefined

    return <SwapDataProvider>
        <FormWrapper partner={partner}>
            <Widget>
                <ValidationProvider>
                    <FundingLayout partner={partner} />
                </ValidationProvider>
            </Widget>
        </FormWrapper>
    </SwapDataProvider>
}

/** One form, two layouts: how the user funds the swap decides which one renders. */
const FundingLayout: FC<{ partner: Partner | undefined }> = ({ partner }) => {
    const { values } = useFormikContext<SwapFormValues>()
    const { swapModalOpen, setSwapError, swapId, swapBasicData } = useSwapDataState()
    const { setSwapId } = useSwapDataUpdate()
    const { onFormChange, onSwapModalStateChange } = useCallbacks()
    const isManual = values.depositMethod === 'deposit_address'

    useEffect(() => {
        onFormChange(values)
    }, [values, onFormChange])

    const dropSwap = () => {
        setSwapId(undefined)
        setSwapError?.(null)
        onSwapModalStateChange(false)
    }

    // A manual swap writes /swap/{id} into the URL when it auto-creates. Neither that
    // path nor the swap belongs to the other layout, so drop both when it changes.
    const previousIsManual = useRef(isManual)
    useEffect(() => {
        if (previousIsManual.current === isManual) return
        previousIsManual.current = isManual
        dropSwap()
    }, [isManual])

    // The switch can happen while the manual swap is still being created.
    const hasLateManualSwap = !isManual && !swapModalOpen && !!swapId && !!swapBasicData?.use_deposit_address
    useEffect(() => {
        if (hasLateManualSwap) dropSwap()
    }, [hasLateManualSwap])

    return <>
        {!swapModalOpen && <DepositMethodComponent />}
        {isManual
            ? <DepositAddressForm partner={partner} isSwapPage />
            : <NetworkForm partner={partner} />}
    </>
}
