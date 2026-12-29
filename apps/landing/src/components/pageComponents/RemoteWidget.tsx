"use client"

import { useEffect, useRef, useState, type RefObject } from 'react'
import { isChunkLoadError } from '@layerswap/wallet-core/chunkLoadRecovery'
import { defaultErrorLogger, type ErrorEventType, type WidgetTelemetryEvent } from '@layerswap/widget-types'
import { mountWidget, mountDepositWidget, type SwapWidgetHandle, type WidgetProps, type DepositWidgetProps } from '@layerswap/widget-js'
import WidgetLoadingState from './WidgetLoadingState'
import { captureWidgetError, captureWidgetTelemetry, telemetry } from '@/lib/telemetry'

type Props =
    | { kind: 'swap'; options: WidgetProps; widgetRef?: RefObject<SwapWidgetHandle | null> }
    | { kind: 'deposit'; options: DepositWidgetProps }

type LoadStatus = 'loading' | 'ready' | 'failed' | 'chunk-failed'

// The CDN widget owns process-global state. Serialize pending mounts so a
// route change or Strict Mode replay cannot leave two instances alive.
let pendingMount: Promise<void> = Promise.resolve()

export default function RemoteWidget(props: Props) {
    const container = useRef<HTMLDivElement>(null)
    const [attempt, setAttempt] = useState(0)
    const [status, setStatus] = useState<LoadStatus>('loading')

    useEffect(() => {
        const target = document.createElement('div')
        container.current.appendChild(target)
        let disposed = false
        let destroy: (() => void) | undefined
        setStatus('loading')

        let finishLoad: ReturnType<typeof telemetry.startOperation> | undefined
        pendingMount = pendingMount.then(async () => {
            if (disposed) return
            finishLoad = telemetry.startOperation('widget_load', { kind: props.kind })
            // Keep the CDN widget in its own React root and bundled runtime,
            // independent of the host application's React version.
            const onError = props.options.callbacks?.onError ?? defaultErrorLogger
            const callbacks = {
                ...props.options.callbacks,
                onError: (event: ErrorEventType) => {
                    captureWidgetError(event)
                    onError(event)
                },
                onTelemetry: (event: WidgetTelemetryEvent) => {
                    captureWidgetTelemetry(event)
                    props.options.callbacks?.onTelemetry?.(event)
                },
            }
            const handle = props.kind === 'deposit'
                ? await mountDepositWidget(target, { ...props.options, callbacks })
                : await mountWidget(target, { ...props.options, callbacks })
            if (disposed) {
                handle.destroy()
                return
            }
            destroy = () => handle.destroy()
            if (props.kind === 'swap' && props.widgetRef && 'setRoute' in handle) props.widgetRef.current = handle as SwapWidgetHandle
            finishLoad('succeeded')
            setStatus('ready')
        }).catch(error => {
            if (!disposed) {
                finishLoad?.('failed')
                telemetry.captureException(error, { source: 'widget-loader', kind: props.kind })
                setStatus(isChunkLoadError(error) ? 'chunk-failed' : 'failed')
            }
        })

        return () => {
            disposed = true
            if (props.kind === 'swap' && props.widgetRef) props.widgetRef.current = null
            destroy?.()
            target.remove()
        }
    }, [props.kind, props.options, attempt])

    function handleRetry() {
        // Module Federation can reuse a rejected shared dependency across remounts.
        if (status === 'chunk-failed') {
            window.location.reload()
            return
        }

        setAttempt(value => value + 1)
    }

    return (
        <>
            <div ref={container} aria-busy={status === 'loading'} />
            {status !== 'ready' && (
                <WidgetLoadingState kind={props.kind} failed={status === 'failed' || status === 'chunk-failed'} onRetry={handleRetry} />
            )}
        </>
    )
}
