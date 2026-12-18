import { createTelemetry } from '@layerswap/telemetry/browser'
import { widgetErrorImpact } from '@layerswap/telemetry/widget-errors'
import { shouldCaptureWidgetTelemetry } from '@layerswap/telemetry/widget-events'
import type { ErrorEventType, WidgetTelemetryEvent } from '@layerswap/widget-types'

const publicRoutes = new Set([
    '/', '/404', '/deposit', '/help', '/imtblRedirect', '/integration', '/networks',
    '/transfer/dai', '/transfer/sei', '/transfer/starknet_usdc',
])

export const telemetry = createTelemetry({
    app: 'layerswap-landing',
    normalizePath(pathname) {
        const path = pathname.replace(/\/$/, '') || '/'
        if (publicRoutes.has(path)) return path
        return /^\/transfer\/[^/]+$/.test(path) ? '/transfer/[network]' : '/[path]'
    },
})

export function captureWidgetTelemetry(event: WidgetTelemetryEvent): void {
    if (shouldCaptureWidgetTelemetry(event)) telemetry.captureEvent(event.name, event.attributes)
}

export function captureWidgetError(event: ErrorEventType): void {
    if (widgetErrorImpact(event) !== 'user') return
    const { message, name, stack, ...context } = event
    const error = new Error(message || event.type)
    error.name = name || event.type
    if (stack) error.stack = stack
    telemetry.captureException(error, { ...context, source: 'layerswap-widget' })
}
