const REDACTED = '[REDACTED]'
const MAX_DEPTH = 8
const DEPTH_LIMIT = '[Maximum depth reached]'
const CIRCULAR = '[Circular]'
const SIZE_LIMIT = '[Maximum size reached]'
const TRUNCATED_KEY = '[truncated]'
export const MAX_CONTEXT_VALUE_LENGTH = 8_192
// Values emitted per sanitization root (one payload, one console argument or one context attribute).
// Releasing ancestors lets shared (DAG) references serialize as copies, so a
// node budget bounds width the way MAX_DEPTH bounds height.
export const MAX_NODES = 5_000

interface Traversal {
    ancestors: WeakSet<object>
    budget: number
}

const createTraversal = (): Traversal => ({ ancestors: new WeakSet(), budget: MAX_NODES })

// The ONLY code that adds to / removes from `ancestors`. Membership means
// "on the current path", so a shared reference is a copy and only a true
// back-edge is reported as a cycle. Release happens in `finally`, so an early
// return or a validation throw inside `visit` never leaves a node marked.
function withAncestor<T>(traversal: Traversal, node: object, onCycle: () => T, visit: () => T): T {
    if (traversal.ancestors.has(node)) return onCycle()
    traversal.ancestors.add(node)
    try {
        return visit()
    }
    finally {
        traversal.ancestors.delete(node)
    }
}

// Matched as substrings of the lower-cased, alphanumeric-only key, so `Set-Cookie`,
// `api_key` and `x-api-key` all match. A new telemetry field whose name contains
// none of these (e.g. `pin`, `otp`) is not covered: add its fragment here and a
// case to `apps/bridge/lib/__tests__/telemetry-sanitizer.test.mjs` before emitting it.
const normalizedSensitiveKeys = [
    'authorization',
    'cookie',
    'setcookie',
    'apikey',
    'accesstoken',
    'refreshtoken',
    'idtoken',
    'password',
    'passphrase',
    'privatekey',
    'clientsecret',
    'mnemonic',
    'seedphrase',
    'bearertoken',
    'authtoken',
    'sessiontoken',
    'sessionkey',
    'secret',
    'jwt',
    'credential',
]

// Short words that are only credentials as a whole key segment: `auth` but not
// `author`/`isAuthenticated`. `session` alone is telemetry session metadata
// (`session.id`, `sessionId`), so only its token/key forms are listed above.
const sensitiveKeySegments = ['auth']
// A signature is the value only when it is the key's head noun (`txSignature`),
// not a qualifier (`signatureRequired`).
const sensitiveFinalSegments = ['signature', 'signatures']

function keySegments(key: string): string[] {
    return key
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
}

function isSensitiveKey(key: string): boolean {
    const normalizedKey = key.replace(/[^a-z0-9]/gi, '').toLowerCase()
    if (normalizedSensitiveKeys.some(sensitiveKey => normalizedKey.includes(sensitiveKey))) return true
    const segments = keySegments(key)
    return segments.some(segment => sensitiveKeySegments.includes(segment))
        || sensitiveFinalSegments.includes(segments[segments.length - 1])
}

const SENSITIVE_TEXT_KEYS = 'authorization|auth|auth[_-]?token|cookie|set[_-]?cookie|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|bearer[_-]?token|session[_-]?token|password|passphrase|private[_-]?key|client[_-]?secret|secret|jwt|credentials?|mnemonic|seed[_-]?phrase|signature'
const SENSITIVE_KEY_VALUE_PATTERN = new RegExp(
    `((?:${SENSITIVE_TEXT_KEYS})["']?\\s*[:=]\\s*)("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\\[[^\\]]*\\]|\\{[^}]*\\}|[^,&}\\n]+)`,
    'gi',
)

function redactSensitiveText(value: string): string {
    return value
        .replace(
            /([?&#](?:code|state|code[_-]?verifier)=)[^&#\s]*/gi,
            `$1${REDACTED}`,
        )
        .replace(/(bearer\s+)[a-z0-9._~+/=-]+/gi, `$1${REDACTED}`)
        .replace(
            /([?&](?:auth|token|key|sig|secret|jwt|session[_-]?token|credentials?|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|password|passphrase|private[_-]?key|client[_-]?secret|mnemonic|seed[_-]?phrase|signature)=)[^&#\s]*/gi,
            `$1${REDACTED}`,
        )
        // Quoted, bracketed and braced values are redacted whole, escapes
        // included, so JSON-serialized console arguments keep no credential
        // tail. A bare value runs to the next delimiter rather than the next
        // space: "Basic <credential>", cookie lists and seed phrases all
        // contain spaces.
        .replace(
            SENSITIVE_KEY_VALUE_PATTERN,
            (_match, prefix: string, value: string) => {
                const quote = value[0] === '"' || value[0] === "'" ? value[0] : ''
                return `${prefix}${quote}${REDACTED}${quote}`
            },
        )
}

const ABSOLUTE_URL = /\b(?:https?|wss?):\/\/[^\s"<>`]+/gi
const RELATIVE_URL = /(^|[\s"'`(=,])(\/+[^\s"<>`/][^\s"<>`]*)/g

/**
 * Reduces URLs inside free text to what is safe to report. Pages of this app become their route
 * template, script and style URLs keep their path and position, and other URLs keep only their origin.
 */
export function redactUrls(text: string, origin: string, normalizePath: (pathname: string) => string): string {
    const redact = (match: string): string => {
        const tail = /[).,;:']*$/.exec(match)![0]
        const link = match.slice(0, match.length - tail.length)
        const position = /(?::\d+){1,2}$/.exec(link)?.[0] ?? ''
        try {
            const prefix = (url: URL) => /^\/(?!\/)/.test(link) ? '' : url.origin
            const file = new URL(link.slice(0, link.length - position.length), origin)
            if (/\.(?:m?js|css)$/.test(file.pathname) && (file.origin !== origin || file.pathname.includes('/_next/'))) {
                return `${prefix(file)}${file.pathname}${position}${tail}`
            }
            const url = new URL(link, origin)
            return `${prefix(url)}${url.origin === origin ? normalizePath(url.pathname) : '/[path]'}${tail}`
        }
        catch { return `[url]${tail}` }
    }
    return text
        .replace(ABSOLUTE_URL, redact)
        .replace(RELATIVE_URL, (_match, before: string, path: string) => before + redact(path))
}

/**
 * Console arguments are redacted as structured values before they are flattened into a single message.
 */
export function serializeConsoleArgs(args: unknown[]): string {
    return args.map(arg => {
        const sanitized = sanitizeValue(arg)
        if (typeof sanitized === 'string') return sanitized
        if (sanitized === null || sanitized === undefined || typeof sanitized !== 'object') return String(sanitized)
        try {
            return JSON.stringify(sanitized)
        }
        catch {
            return '[Unserializable]'
        }
    }).join(' ')
}

function sanitizeString(value: string): string {
    const sanitized = redactSensitiveText(value)
    return sanitized.length > MAX_CONTEXT_VALUE_LENGTH
        ? `${sanitized.slice(0, MAX_CONTEXT_VALUE_LENGTH)}...[truncated]`
        : sanitized
}

export function sanitizeValue(value: unknown, key = ''): unknown {
    return sanitizeNode(value, key, createTraversal(), 0)
}

function sanitizeNode(value: unknown, key: string, traversal: Traversal, depth: number): unknown {
    traversal.budget -= 1 // charge every emitted value, markers included
    if (isSensitiveKey(key)) return REDACTED
    if (typeof value === 'string') return sanitizeString(value)
    if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function') {
        return String(value)
    }
    if (value === null || value === undefined || typeof value !== 'object') return value
    if (depth >= MAX_DEPTH) return DEPTH_LIMIT
    return withAncestor<unknown>(traversal, value, () => CIRCULAR, () => {
        if (value instanceof Error) {
            return {
                name: sanitizeNode(value.name, '', traversal, depth + 1),
                message: sanitizeNode(value.message, '', traversal, depth + 1),
                stack: value.stack ? sanitizeNode(value.stack, '', traversal, depth + 1) : undefined,
            }
        }

        if (Array.isArray(value)) {
            const items: unknown[] = []
            for (const item of value) {
                if (traversal.budget <= 0) {
                    items.push(SIZE_LIMIT)
                    break
                }
                items.push(sanitizeNode(item, key, traversal, depth + 1))
            }
            return items
        }

        const result: Record<string, unknown> = {}
        for (const [nestedKey, nestedValue] of Object.entries(value)) {
            if (traversal.budget <= 0) {
                result[TRUNCATED_KEY] = SIZE_LIMIT
                break
            }
            result[nestedKey] = sanitizeNode(nestedValue, nestedKey, traversal, depth + 1)
        }
        return result
    })
}

/**
 * Flattens nested context into dotted string attributes for event and session metadata. Each top-level attribute is sanitized with its own traversal;
 * recursion only ever receives the fresh object sanitizeValue built, so cycle
 * policy has one owner: `withAncestor`.
 */
export function flattenContext(
    value: Record<string, unknown>,
    prefix = '',
    result: Record<string, string> = {},
): Record<string, string> {
    for (const [key, rawValue] of Object.entries(value)) {
        if (rawValue === undefined || rawValue === null) continue

        const outputKey = prefix ? `${prefix}.${key}` : key
        const sanitizedValue = sanitizeValue(rawValue, key)

        if (
            sanitizedValue !== null
            && !Array.isArray(sanitizedValue)
            && typeof sanitizedValue === 'object'
        ) {
            flattenContext(sanitizedValue as Record<string, unknown>, outputKey, result)
            continue
        }

        const serialized = typeof sanitizedValue === 'string'
            ? sanitizedValue
            : JSON.stringify(sanitizedValue)

        if (serialized !== undefined) {
            result[outputKey] = serialized.length > MAX_CONTEXT_VALUE_LENGTH
                ? `${serialized.slice(0, MAX_CONTEXT_VALUE_LENGTH)}...[truncated]`
                : serialized
        }
    }

    return result
}
