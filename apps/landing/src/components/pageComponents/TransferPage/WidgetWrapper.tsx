"use client"

import type { WidgetConfig } from '@layerswap/widget-js'
import { useMemo } from 'react'
import { walletDefaults, widgetConfig } from '@/lib/widgetConfig'
import RemoteWidget from '../RemoteWidget'

type WidgetWrapperProps = {
    initialValues: WidgetConfig['initialValues']
    className?: string
}

export const WidgetWrapper = ({ initialValues, className = 'sm:w-[600px]' }: WidgetWrapperProps) => {
    const options = useMemo(() => ({
        config: { ...widgetConfig, initialValues },
        walletDefaults,
    }), [initialValues])

    return (
        <div className={className}>
            <RemoteWidget kind="swap" options={options} />
        </div>
    )
}
