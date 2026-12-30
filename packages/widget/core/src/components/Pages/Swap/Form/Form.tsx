'use client'
import { SwapDataProvider } from "@/context/swap";
import NetworkForm from "./NetworkForm";
import FormWrapper from "./FormWrapper";
import { Widget } from "@/components/Widget/Index";
import { ValidationProvider } from "@/context/validationContext";
import { useInitialSettings } from "@/context/settings";
import LayerSwapApiClient from "@/lib/apiClients/layerSwapApiClient";
import useSWR from "swr";
import type { ApiResponse } from "@layerswap/widget-types";
import { Partner } from "@/Models/Partner";

export default function Form() {
    const { appName } = useInitialSettings()

    const layerswapApiClient = new LayerSwapApiClient()
    const { data: partnerData } = useSWR<ApiResponse<Partner>>(appName && `/internal/apps?name=${appName}`, layerswapApiClient.fetcher)
    const partner = appName && partnerData?.data?.client_id?.toLowerCase() === (appName as string)?.toLowerCase() ? partnerData?.data : undefined

    return (
        <SwapDataProvider>
            <FormWrapper partner={partner}>
                <Widget>
                    <ValidationProvider>
                        <NetworkForm partner={partner} />
                    </ValidationProvider>
                </Widget>
            </FormWrapper>
        </SwapDataProvider>
    )
}
