"use client"

import type { WidgetConfig } from '@layerswap/widget-js'
import { useMemo } from 'react'
import { walletDefaults, widgetConfig } from '@/lib/widgetConfig'
import RemoteWidget from '../RemoteWidget'

type WidgetWrapperProps = {
    initialValues: WidgetConfig['initialValues']
}

export const WidgetWrapper = ({ initialValues }: WidgetWrapperProps) => {
    const options = useMemo(() => ({
        config: { ...widgetConfig, initialValues },
        walletDefaults,
    }), [initialValues])

    return (
        <div className="sm:w-[600px]">
            <RemoteWidget kind="swap" options={options} />
        </div>
    )
}
