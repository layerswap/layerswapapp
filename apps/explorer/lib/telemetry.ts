import { createRandomId } from '@layerswap/widget-types'
import { explorerVersion } from './apiClient'
import { flattenContext, sanitizeValue, serializeConsoleArgs } from './telemetry-sanitizer'

type Signal = 'events' | 'exceptions' | 'logs' | 'measurements'
type Attributes = Record<string, string>
type Session = { id: string; attributes: Attributes }
type Batch = {
    meta: string
    signals: Partial<Record<Signal, string[]>>
}

const APP = {
    name: 'layerswap-explorer',
    version: process.env.NEXT_PUBLIC_TELEMETRY_RELEASE || 'unknown-release',
    release: process.env.NEXT_PUBLIC_TELEMETRY_RELEASE || 'unknown-release',
    environment: explorerVersion === 'sandbox' ? 'testnet' : 'mainnet',
}
const AXIOM_ENABLED = process.env.NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED === 'true'
const endpoint = AXIOM_ENABLED ? process.env.NEXT_PUBLIC_AXIOM_TELEMETRY_PATH : undefined

// Leave room under the browser's 64 KiB keepalive budget for batch framing.
const MAX_QUEUED_BYTES = 48 * 1024
const DEDUPE_WINDOW_MS = 5_000
const DEDUPE_EXCEPTIONS = process.env.NODE_ENV !== 'development'
const encoder = new TextEncoder()
const sessionStorageKey = 'layerswap:telemetry-session'
let session: Session | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let queuedBytes = 0
let batches: Batch[] = []
let unloading = false
let lastException: { key: string; at: number } | undefined

export function initTelemetry(): boolean {
    if (!endpoint || typeof window === 'undefined') return false
    if (session) return true

    let id = createRandomId()
    try {
        // Only the id survives reloads.
        id = window.sessionStorage.getItem(sessionStorageKey) || id
        window.sessionStorage.setItem(sessionStorageKey, id)
    }
    catch { /* Storage can be disabled in embeds. */ }
    session = { id, attributes: {} }

    window.addEventListener('error', event => {
        captureException(event.error ?? event.message, { source: 'window.error' })
    })
    window.addEventListener('unhandledrejection', event => {
        captureException(event.reason, { source: 'unhandledrejection' })
    })
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flush(true)
    })
    // Registered before other capture listeners, so events they queue on hide flush with keepalive.
    window.addEventListener('pagehide', () => { unloading = true }, { capture: true })
    window.addEventListener('pageshow', () => { unloading = false })
    window.addEventListener('pagehide', () => flush(true))

    const original = window.console.error.bind(window.console)
    window.console.error = (...args: unknown[]) => {
        original(...args)
        try {
            const error = args.find(arg => arg instanceof Error)
            captureException(error ?? serializeConsoleArgs(args), { source: 'console.error' })
        }
        catch { /* Console formatting cannot interfere with the app. */ }
    }
    return true
}

function flush(keepalive = false) {
    clearTimeout(timer)
    timer = undefined
    const pending = batches
    batches = []
    queuedBytes = 0
    if (!endpoint) return

    for (const batch of pending) {
        const signals = Object.entries(batch.signals).map(([key, items]) => `"${key}":[${items.join(',')}]`)
        const body = `{"meta":${batch.meta},${signals.join(',')}}`
        // Reporting network failures here would feed the console capture back
        // into the same endpoint. Ingestion failures are logged on the server.
        void fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive,
        }).catch(() => {})
    }
}

function enqueue(signal: Signal, fields: Record<string, unknown>): boolean {
    if (!initTelemetry()) return false
    try {
        const meta = JSON.stringify(sanitizeValue({
            app: APP, session, view: { name: window.location.pathname },
            page: { id: window.location.pathname, attributes: {
                deployment_environment: process.env.NEXT_PUBLIC_TELEMETRY_DEPLOYMENT || 'unknown',
            } },
        }))
        const payload = JSON.stringify(sanitizeValue({ ...fields, timestamp: new Date().toISOString() }))
        const payloadBytes = encoder.encode(payload).length + 1
        const metaBytes = encoder.encode(meta).length + 80
        if (metaBytes + payloadBytes > MAX_QUEUED_BYTES) return false

        let batch = batches.at(-1)
        const bytes = payloadBytes + (batch?.meta === meta ? 0 : metaBytes)
        if (queuedBytes + bytes > MAX_QUEUED_BYTES) {
            flush(unloading || document.visibilityState === 'hidden')
            batch = undefined
        }
        if (batch?.meta !== meta) {
            batch = { meta, signals: {} }
            batches.push(batch)
            queuedBytes += metaBytes
        }
        const entries = batch.signals[signal] ??= []
        entries.push(payload)
        queuedBytes += payloadBytes
        timer ??= setTimeout(flush, 1000)
        return true
    }
    catch { return false }
}

export function captureEvent(name: string, attributes?: Record<string, unknown>): boolean {
    if (!initTelemetry()) return false
    try { return enqueue('events', { name, attributes: attributes && flattenContext(attributes) }) }
    catch { return false }
}

export function captureException(error: unknown, context?: Record<string, unknown>): boolean {
    if (!initTelemetry()) return false
    try {
        const { name, message, stack } = error instanceof Error ? error : new Error(serializeConsoleArgs([error]))
        if (message.includes('ResizeObserver loop')) return false
        // React logs an uncaught render error and rethrows it, and error loops repeat one message.
        const key = `${name}:${message}`
        const now = Date.now()
        if (DEDUPE_EXCEPTIONS && lastException?.key === key && now - lastException.at < DEDUPE_WINDOW_MS) return true
        lastException = { key, at: now }
        return enqueue('exceptions', { type: name, value: message, stack, context: context && flattenContext(context) })
    }
    catch { return false }
}

export function captureMeasurement(name: string, value: number, label: string): void {
    enqueue('measurements', { type: label, values: { [name]: value } })
}
