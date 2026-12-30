import { NetworkType } from '@layerswap/widget-types'
import type { SwapFormValues } from '@/components/Pages/Swap/Form/SwapFormValues'
import { detectPocketUniverse } from '@/lib/pocketUniverse'

export function shouldUseDepository({ from, fromAsset, depositMethod }: Pick<SwapFormValues, 'from' | 'fromAsset' | 'depositMethod'>, sourceIsSupported: boolean, sourceAddress?: string) {
    const usePocketUniverseDepository = depositMethod === 'wallet' && sourceIsSupported && !!sourceAddress
        && from?.type === NetworkType.EVM && !!fromAsset && fromAsset.symbol === from.token?.symbol && !fromAsset.contract && detectPocketUniverse()

    return from?.type === NetworkType.Stellar || usePocketUniverseDepository
}
