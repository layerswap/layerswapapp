import { createTelemetry } from '@layerswap/telemetry/browser'
import { SessionExpiredError } from './Errors/SessionExpiredError'

const basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ''

const staticRoutes = new Set(['/', '/404', '/auth', '/chat', '/claim', '/earnings', '/organizations', '/organizations/list'])
const appPages = ['settings', 'webhooks', 'widget']

/** Organization and app names are part of the path, so report the route template, or `/[path]` for a path it does not know. */
export function dashboardRoute(pathname: string): string {
    const path = (basePath && pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname).replace(/\/$/, '') || '/'
    if (staticRoutes.has(path)) return path
    const [, root, organization, app, ...rest] = path.split('/')
    if (root !== 'organizations' || !organization || rest.length > 1 || (rest[0] && !appPages.includes(rest[0]))) return '/[path]'
    return ['/organizations/[organization]', app && (app === 'settings' ? app : '[app]'), ...rest].filter(Boolean).join('/')
}

export const telemetry = createTelemetry({ app: 'layerswap-dashboard', normalizePath: dashboardRoute })

/** Names a request without its ids or query, which can hold wallet addresses. */
export function describeEndpoint(method: string, endpoint: string) {
    const path = endpoint.split('?', 1)[0]
    return {
        operation: `${method} ${path.replace(/\/(organizations|apps?|webhooks|users|tracked-addresses)\/[^/]+/g, '/$1/:id')}`,
        organization_id: /^\/organizations\/([^/]+)/.exec(path)?.[1],
        app_id: /\/apps?\/([^/]+)/.exec(path)?.[1],
    }
}

type Failure = { response?: { status?: number; data?: { error?: { code?: unknown } } } }

/** Reports how a request ended. The result and any error reach the caller unchanged. */
export async function trackRequest<T>(operation: string, attributes: Record<string, unknown>, send: () => Promise<T>): Promise<T> {
    const finish = telemetry.startOperation(operation, attributes)
    try {
        const result = await send()
        // Some endpoints answer 200 with an error body.
        const error = (result as { error?: { code?: unknown } } | undefined)?.error
        finish(error ? 'failed' : 'succeeded', { reason_code: error ? error.code ?? 'api_error' : undefined })
        return result
    } catch (error) {
        const response = (error as Failure | undefined)?.response
        if (error instanceof SessionExpiredError) finish('rejected', { http_status: 401, reason_code: 'session_expired' })
        else finish('failed', { http_status: response?.status, reason_code: response?.data?.error?.code ?? (response ? 'http_error' : 'network_error') })
        throw error
    }
}
