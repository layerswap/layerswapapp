import { createRandomId } from '@layerswap/widget-types'
import { getBridgeApiVersion } from './apiConfig'
import { flattenContext, sanitizeValue, serializeConsoleArgs } from './telemetry-sanitizer'
import { createSwapContextWriter, updateSessionContext } from './telemetry-session-context'

type Signal = 'events' | 'exceptions' | 'logs' | 'measurements'
type Attributes = Record<string, string>
type Session = { id: string; attributes: Attributes }
type Batch = {
    meta: string
    signals: Partial<Record<Signal, string[]>>
}
type Delivery = { body: string; retries: number }

const APP = {
    name: 'layerswap-frontend',
    version: process.env.NEXT_PUBLIC_TELEMETRY_RELEASE || 'unknown-release',
    release: process.env.NEXT_PUBLIC_TELEMETRY_RELEASE || 'unknown-release',
    environment: getBridgeApiVersion(),
}
const AXIOM_ENABLED = process.env.NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED === 'true'
const LOCAL_LOGGING = process.env.NODE_ENV === 'development' && !AXIOM_ENABLED
const endpoint = AXIOM_ENABLED
    ? process.env.NEXT_PUBLIC_AXIOM_TELEMETRY_PATH || '/api/axiom'
    : LOCAL_LOGGING ? process.env.NEXT_PUBLIC_LOCAL_TELEMETRY_PATH || '/api/local-telemetry' : undefined

// Leave room under the browser's 64 KiB keepalive budget for batch framing.
const MAX_QUEUED_BYTES = 48 * 1024
const MAX_RETRIES = 2
const MAX_RETRY_WAIT_MS = 120_000
const encoder = new TextEncoder()
const sessionStorageKey = 'layerswap:telemetry-session'
let session: Session | undefined
let view: string | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let queuedBytes = 0
let batches: Batch[] = []
let throttledUntil = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined
let retryBytes = 0
let deferredDeliveries: Delivery[] = []

function onTimelinePreview(): boolean {
    return /(?:^|\/)timeline\/?$/.test(window.location.pathname)
}

export function initTelemetry(): boolean {
    if (!endpoint || typeof window === 'undefined' || onTimelinePreview()) return false
    if (session) return true

    let id = createRandomId()
    try {
        // Only the id survives reloads. Wallet and swap metadata belong to the page.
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
    window.addEventListener('pagehide', () => flush(true))

    const levels = LOCAL_LOGGING ? ['debug', 'log', 'info', 'warn', 'error'] as const : ['error'] as const
    for (const level of levels) {
        const original = window.console[level].bind(window.console)
        window.console[level] = (...args: unknown[]) => {
            original(...args)
            try {
                if (level === 'error' && !LOCAL_LOGGING) {
                    const error = args.find(arg => arg instanceof Error)
                    captureException(error ?? serializeConsoleArgs(args), { source: 'console.error' })
                } else {
                    enqueue('logs', { level, message: serializeConsoleArgs(args) })
                }
            }
            catch { /* Console formatting cannot interfere with the app. */ }
        }
    }
    return true
}

function retryAfterMs(header: string | null, retries: number, now: number): number {
    const value = header?.trim() ?? ''
    const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now
    return Number.isFinite(delay) && delay >= 0 ? Math.max(1000, delay) : 2000 * 2 ** retries
}

function drainDeferredDeliveries() {
    retryTimer = undefined
    const remaining = throttledUntil - Date.now()
    const preview = onTimelinePreview()
    if (!preview && remaining > 0 && remaining <= MAX_RETRY_WAIT_MS) {
        retryTimer = setTimeout(drainDeferredDeliveries, remaining)
        return
    }
    const pending = deferredDeliveries
    deferredDeliveries = []
    retryBytes = 0
    if (preview || remaining > 0) return
    for (const delivery of pending) sendDelivery(delivery, false)
}

function deferDelivery(delivery: Delivery) {
    const wait = throttledUntil - Date.now()
    const bytes = encoder.encode(delivery.body).length
    if (wait > MAX_RETRY_WAIT_MS || retryBytes + bytes > MAX_QUEUED_BYTES) return
    deferredDeliveries.push(delivery)
    retryBytes += bytes
    retryTimer ??= setTimeout(drainDeferredDeliveries, Math.max(0, wait))
}

function sendDelivery(delivery: Delivery, keepalive: boolean) {
    if (!endpoint || onTimelinePreview()) return
    if (Date.now() < throttledUntil) {
        deferDelivery(delivery)
        return
    }
    // Logging delivery errors would feed the console capture back into the same route.
    void fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: delivery.body, keepalive,
    }).then(response => {
        if (!AXIOM_ENABLED || response.status !== 429 || onTimelinePreview()) return
        const now = Date.now()
        const wait = retryAfterMs(response.headers.get('Retry-After'), delivery.retries, now)
        throttledUntil = Math.max(throttledUntil, now + wait + Math.floor(Math.random() * 250))
        if (delivery.retries < MAX_RETRIES) {
            deferDelivery({ body: delivery.body, retries: delivery.retries + 1 })
        }
    }).catch(() => {})
}

function flush(keepalive = false) {
    clearTimeout(timer)
    timer = undefined
    const pending = batches
    batches = []
    queuedBytes = 0
    if (!endpoint || onTimelinePreview()) return

    for (const batch of pending) {
        const signals = Object.entries(batch.signals).map(([key, items]) => `"${key}":[${items.join(',')}]`)
        const body = `{"meta":${batch.meta},${signals.join(',')}}`
        sendDelivery({ body, retries: 0 }, keepalive)
    }
}

function enqueue(signal: Signal, fields: Record<string, unknown>): boolean {
    if (!initTelemetry()) return false
    try {
        const meta = JSON.stringify(sanitizeValue({
            app: APP, session, view: { name: view || window.location.pathname },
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
            flush()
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
        return enqueue('exceptions', { type: name, value: message, stack, context: context && flattenContext(context) })
    }
    catch { return false }
}

export function captureMeasurement(name: string, value: number, label: string): void {
    enqueue('measurements', { type: label, values: { [name]: value } })
}

const sessionApi = {
    getSession: () => session!,
    setSession: (next: Session) => { session = next },
}
const writeSwapContext = createSwapContextWriter(sessionApi)

export function setSwapContext(attributes: Record<string, unknown>, options: { replaceAttributes?: boolean } = {}): boolean {
    if (!initTelemetry()) return false
    try { return writeSwapContext(flattenContext(attributes), options.replaceAttributes) }
    catch { return false }
}

export function setWalletContext(attributes: Attributes): boolean {
    if (!initTelemetry()) return false
    try { return updateSessionContext(sessionApi, 'wallet', flattenContext(attributes)) }
    catch { return false }
}

export function setTelemetryView(name: string): void {
    view = name
}
