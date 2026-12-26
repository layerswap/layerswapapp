import type { WidgetRoute } from "@layerswap/widget-types";
import type { SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import type { LayerSwapAppSettings } from "@/Models/LayerSwapAppSettings";
import { generateSwapInitialValues } from "./generateSwapInitialValues";

export function applyWidgetControl(values: SwapFormValues, route: WidgetRoute, settings: LayerSwapAppSettings): SwapFormValues {
    let source = { from: values.from?.name, fromAsset: values.fromAsset?.symbol }
    let destination = { to: values.to?.name, toAsset: values.toAsset?.symbol }
    const flipTo = route.to && !route.from && route.to === source.from && route.to !== destination.to
    const flipFrom = route.from && !route.to && route.from === destination.to && route.from !== source.from
    if (flipTo || flipFrom) {
        [source, destination] = [{ from: destination.to, fromAsset: destination.toAsset }, { to: source.from, toAsset: source.fromAsset }]
    }
    if (route.from && route.from !== source.from) source.fromAsset = undefined
    if (route.to && route.to !== destination.to) destination.toAsset = undefined
    const { from, fromAsset, to, toAsset } = generateSwapInitialValues(settings, { ...source, ...destination, ...route }, 'cross-chain')
    return { ...values, from, fromAsset, to, toAsset }
}
