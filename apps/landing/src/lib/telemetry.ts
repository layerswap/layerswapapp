import { createTelemetry } from '@layerswap/telemetry/browser'
import type { ErrorEventType } from '@layerswap/widget-types'

export const telemetry = createTelemetry({ app: 'layerswap-landing' })

export function captureWidgetError(event: ErrorEventType): void {
    const { message, name, stack, ...context } = event
    const error = new Error(message || event.type)
    error.name = name || event.type
    if (stack) error.stack = stack
    telemetry.captureException(error, { ...context, source: 'layerswap-widget' })
}
