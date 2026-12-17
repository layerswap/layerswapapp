import { useCallback, useEffect } from 'react'
import { useReportWebVitals } from 'next/web-vitals'
import type { Telemetry } from './browser'
import { createEngagementClock } from './engagement'
import { createId } from './id'

interface Props {
    telemetry: Pick<Telemetry, 'captureEvent' | 'captureMeasurement' | 'setTelemetryView'>
    /** Route template, for example `/swap/[swapId]`. */
    route: string
    /** Starts a new page view when it changes on the same route. Never sent. */
    navigationKey?: string
}

/** Page views, active time and Web Vitals. Mount once, above the pages. Renders no UI. */
export function TelemetryExperience({ telemetry, route, navigationKey }: Props) {
    // The hook subscribes again whenever the callback identity changes.
    useReportWebVitals(useCallback(({ name, value }: { name: string; value: number }) => {
        telemetry.captureMeasurement(name.toLowerCase(), value, 'web-vitals')
    }, [telemetry]))

    useEffect(() => {
        telemetry.setTelemetryView(route)
        let disposed = false
        const clock = createEngagementClock(() => performance.now())
        let sequence = 0
        let started = false
        const context = { page_view_id: createId(), route }
        const flush = () => {
            const activeMs = clock.flush()
            if (started && activeMs > 0) telemetry.captureEvent('browser_experience', { ...context, step: 'engagement', active_ms: activeMs, sequence: ++sequence })
        }
        const visibility = () => { clock.visibility(document.visibilityState === 'visible' && document.hasFocus()); flush() }
        const activity = () => clock.activity()
        const hide = () => { clock.visibility(false); flush() }
        visibility()
        // StrictMode's simulated mount must not manufacture an extra page view.
        queueMicrotask(() => {
            if (!disposed) {
                started = true
                telemetry.captureEvent('browser_experience', { ...context, step: 'page_viewed' })
            }
        })
        const interval = window.setInterval(flush, 60_000)
        // Queue final engagement before the telemetry transport flushes on hide.
        document.addEventListener('visibilitychange', visibility, { capture: true })
        window.addEventListener('focus', visibility)
        window.addEventListener('blur', visibility)
        window.addEventListener('pagehide', hide, { capture: true })
        window.addEventListener('pageshow', visibility)
        for (const name of ['pointerdown', 'keydown', 'scroll']) document.addEventListener(name, activity, { passive: true, capture: true })
        return () => {
            disposed = true
            hide()
            clearInterval(interval)
            document.removeEventListener('visibilitychange', visibility, { capture: true })
            window.removeEventListener('focus', visibility)
            window.removeEventListener('blur', visibility)
            window.removeEventListener('pagehide', hide, true)
            window.removeEventListener('pageshow', visibility)
            for (const name of ['pointerdown', 'keydown', 'scroll']) document.removeEventListener(name, activity, true)
        }
    }, [telemetry, route, navigationKey])
    return null
}
