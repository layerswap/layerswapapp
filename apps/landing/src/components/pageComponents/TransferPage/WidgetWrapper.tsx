"use client"

import type { SwapWidgetHandle, WidgetConfig } from '@layerswap/widget-js'
import { useMemo, type RefObject } from 'react'
import { walletDefaults, widgetConfig } from '@/lib/widgetConfig'
import RemoteWidget from '../RemoteWidget'

type WidgetWrapperProps = {
    initialValues?: WidgetConfig['initialValues']
    widgetRef?: RefObject<SwapWidgetHandle | null>
}

export const WidgetWrapper = ({ initialValues, widgetRef }: WidgetWrapperProps) => {
    const options = useMemo(() => ({
        config: { ...widgetConfig, initialValues },
        walletDefaults,
    }), [initialValues])

    return (
        <div className="w-full">
            <RemoteWidget kind="swap" options={options} widgetRef={widgetRef} />
        </div>
    )
}
