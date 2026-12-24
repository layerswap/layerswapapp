import { createId } from './id'
import { flattenContext, redactUrls, sanitizeValue, serializeConsoleArgs } from './sanitize'

type Signal = 'events' | 'exceptions' | 'logs' | 'measurements'
type Attributes = Record<string, string>
type Session = { id: string; attributes: Attributes }
type Batch = { meta: string; signals: Partial<Record<Signal, string[]>> }

export type OperationOutcome = 'succeeded' | 'failed' | 'rejected' | 'empty'
export type Telemetry = ReturnType<typeof createTelemetry>

export interface TelemetryOptions {
    app: string
    environment?: string
    /** Opt in to the bridge's local browser.jsonl logging during development. */
    localLogging?: boolean
    excludePath?: (pathname: string) => boolean
    /** Maps a path to its route template, for apps whose paths contain user data. Also applied to URLs in errors. */
    normalizePath?: (pathname: string) => string
}

export function createTelemetry(options: TelemetryOptions) {
    const APP = {
        name: options.app,
        version: process.env.NEXT_PUBLIC_TELEMETRY_RELEASE || 'unknown-release',
        release: process.env.NEXT_PUBLIC_TELEMETRY_RELEASE || 'unknown-release',
        environment: options.environment,
    }
    const AXIOM_ENABLED = process.env.NEXT_PUBLIC_AXIOM_TELEMETRY_ENABLED === 'true'
    const LOCAL_LOGGING = !!options.localLogging && process.env.NODE_ENV === 'development' && !AXIOM_ENABLED
    const endpoint = AXIOM_ENABLED
        ? process.env.NEXT_PUBLIC_AXIOM_TELEMETRY_PATH || '/api/axiom'
        : LOCAL_LOGGING ? process.env.NEXT_PUBLIC_LOCAL_TELEMETRY_PATH || '/api/local-telemetry' : undefined

    // Leave room under the browser's 64 KiB keepalive budget for batch framing.
    const MAX_QUEUED_BYTES = 48 * 1024
    const DEDUPE_WINDOW_MS = 5_000
    const DEDUPE_EXCEPTIONS = process.env.NODE_ENV !== 'development'
    const encoder = new TextEncoder()
    const sessionStorageKey = 'layerswap:telemetry-session'
    let session: Session | undefined
    let view: string | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let queuedBytes = 0
    let batches: Batch[] = []
    let unloading = false
    let lastException: { key: string; at: number } | undefined

    function onExcludedPath(): boolean {
        return options.excludePath?.(window.location.pathname) ?? false
    }

    function pagePath(): string {
        return options.normalizePath?.(window.location.pathname) ?? window.location.pathname
    }

    function cleanText(text: string): string {
        return options.normalizePath ? redactUrls(text, window.location.origin, options.normalizePath) : text
    }

    function initTelemetry(): boolean {
        if (!endpoint || typeof window === 'undefined' || onExcludedPath()) return false
        if (session) return true

        let id = createId()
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
        // On window, so it runs after document listeners: web-vitals reports CLS and INP from one.
        window.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flush(true)
        })
        // Registered before other capture listeners, so events they queue on hide flush with keepalive.
        window.addEventListener('pagehide', () => { unloading = true }, { capture: true })
        window.addEventListener('pageshow', () => { unloading = false })
        window.addEventListener('pagehide', () => flush(true))

        // Capture phase, so a handler that stops propagation cannot hide the click.
        document.addEventListener('click', event => {
            const element = event.target instanceof Element ? event.target.closest('[data-telemetry-action]') : null
            const action = element?.getAttribute('data-telemetry-action')
            if (action) captureInteraction(action)
        }, { capture: true })

        const levels = LOCAL_LOGGING ? ['debug', 'log', 'info', 'warn', 'error'] as const : ['error'] as const
        for (const level of levels) {
            const original = window.console[level].bind(window.console)
            window.console[level] = (...args: unknown[]) => {
                original(...args)
                try {
                    if (level === 'error' && !LOCAL_LOGGING) {
                        const error = args.find(arg => arg instanceof Error)
                        const details = error ? args.filter(arg => arg !== error) : []
                        captureException(error ?? serializeConsoleArgs(args), {
                            source: 'console.error',
                            console_message: details.length ? serializeConsoleArgs(details) : undefined,
                        })
                    } else {
                        enqueue('logs', { level, message: serializeConsoleArgs(args) })
                    }
                }
                catch { /* Console formatting cannot interfere with the app. */ }
            }
        }
        return true
    }

    function flush(keepalive = false) {
        clearTimeout(timer)
        timer = undefined
        const pending = batches
        batches = []
        queuedBytes = 0
        if (!endpoint || onExcludedPath()) return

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
                app: APP, session, view: { name: view || pagePath() },
                page: { id: pagePath(), attributes: {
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

    function captureEvent(name: string, attributes?: Record<string, unknown>): boolean {
        if (!initTelemetry()) return false
        try { return enqueue('events', { name, attributes: attributes && flattenContext(attributes) }) }
        catch { return false }
    }

    function captureException(error: unknown, context?: Record<string, unknown>): boolean {
        if (!initTelemetry()) return false
        try {
            const { name, message, stack } = error instanceof Error ? error : new Error(serializeConsoleArgs([error]))
            if (message.includes('ResizeObserver loop')) return false
            // React logs an uncaught render error and rethrows it, and error loops repeat one message.
            const key = `${name}:${message}`
            const now = Date.now()
            if (DEDUPE_EXCEPTIONS && lastException?.key === key && now - lastException.at < DEDUPE_WINDOW_MS) return true
            lastException = { key, at: now }
            return enqueue('exceptions', {
                type: name, value: cleanText(message), stack: stack && cleanText(stack),
                context: context && Object.fromEntries(Object.entries(flattenContext(context)).map(([field, value]) => [field, cleanText(value)])),
            })
        }
        catch { return false }
    }

    function captureMeasurement(name: string, value: number, label: string): void {
        enqueue('measurements', { type: label, values: { [name]: value } })
    }

    function captureInteraction(action: string, attributes?: Record<string, unknown>): boolean {
        if (!initTelemetry()) return false
        return captureEvent('app_interaction', { ...attributes, action, route: view || pagePath() })
    }

    /** Reports only completion, with the fields `widget_operation` uses. Later calls are ignored. */
    function startOperation(operation: string, attributes?: Record<string, unknown>) {
        // From the URL: a new page's first requests start before its view is set.
        const route = typeof window === 'undefined' ? undefined : pagePath()
        const started = performance.now()
        let finished = false
        return (outcome: OperationOutcome, extra?: Record<string, unknown>): void => {
            if (finished || !initTelemetry()) return
            finished = true
            captureEvent('app_operation', {
                ...attributes, ...extra, operation, operation_id: createId(), outcome,
                duration_ms: Math.round(performance.now() - started), route,
            })
        }
    }

    return {
        initTelemetry,
        captureEvent,
        captureInteraction,
        startOperation,
        captureException,
        captureMeasurement,
        getSession: () => session!,
        setSession: (next: Session) => { session = next },
        setTelemetryView: (name: string) => { view = name },
    }
}
