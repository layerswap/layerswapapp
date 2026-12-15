"use client"

import { useEffect, useRef, useState } from 'react'
import { mountWidget, mountDepositWidget, type WidgetProps, type DepositWidgetProps } from '@layerswap/widget-js'
import WidgetLoadingState from './WidgetLoadingState'

type Props =
    | { kind: 'swap'; options: WidgetProps }
    | { kind: 'deposit'; options: DepositWidgetProps }

// The CDN widget owns process-global state. Serialize pending mounts so a
// route change or Strict Mode replay cannot leave two instances alive.
let pendingMount: Promise<void> = Promise.resolve()

export default function RemoteWidget(props: Props) {
    const container = useRef<HTMLDivElement>(null)
    const [attempt, setAttempt] = useState(0)
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

    useEffect(() => {
        const target = document.createElement('div')
        container.current.appendChild(target)
        let disposed = false
        let destroy: (() => void) | undefined
        setStatus('loading')

        pendingMount = pendingMount.then(async () => {
            if (disposed) return
            // Keep the CDN widget in its own React root and bundled runtime,
            // independent of the host application's React version.
            const handle = props.kind === 'deposit'
                ? await mountDepositWidget(target, props.options)
                : await mountWidget(target, props.options)
            if (disposed) {
                handle.destroy()
                return
            }
            destroy = () => handle.destroy()
            setStatus('ready')
        }).catch(() => {
            if (!disposed) setStatus('failed')
        })

        return () => {
            disposed = true
            destroy?.()
            target.remove()
        }
    }, [props.kind, props.options, attempt])

    return (
        <>
            <div ref={container} aria-busy={status === 'loading'} />
            {status !== 'ready' && (
                <WidgetLoadingState failed={status === 'failed'} onRetry={() => setAttempt(value => value + 1)} />
            )}
        </>
    )
}
