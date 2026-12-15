import type { ErrorEventType } from '@layerswap/widget-types'
import { isUserRejection } from '@layerswap/wallet-core/errors'
import { widgetErrorImpact as reportedErrorImpact } from '@layerswap/telemetry/widget-errors'

/** Also recognizes rejections that arrive without a reason code. */
export function widgetErrorImpact(event: ErrorEventType) {
    return !event.reasonCode && isUserRejection(event) ? 'expected' : reportedErrorImpact(event)
}
