import type { ErrorEventType } from '@layerswap/widget-types'
import { isUserRejection } from '@layerswap/wallet-core/errors'
import { DIAGNOSTIC_ERROR_TYPES, widgetErrorImpact as reportedErrorImpact } from '@layerswap/telemetry/widget-errors'

// The shared package cannot import the widget's types; this fails to compile if one is renamed.
DIAGNOSTIC_ERROR_TYPES satisfies readonly ErrorEventType['type'][]

/** Also recognizes rejections that arrive without a reason code. */
export function widgetErrorImpact(event: ErrorEventType) {
    return !event.reasonCode && isUserRejection(event) ? 'expected' : reportedErrorImpact(event)
}
