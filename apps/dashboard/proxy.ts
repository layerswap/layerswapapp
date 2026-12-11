import { clearedSessionCookies, sessionCookie, sessionToken, dashboardApi } from "./lib/server/dashboardSession"
import { NextRequest, NextResponse } from "next/server"
import { ApiResponse } from "./models/ApiResponse"
import { Organization } from "./lib/layerSwapApiClient"
import { authReturnUrl } from "./lib/authReturnUrl"

const BASE_PATH = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""

// Sends the user to sign in and back to the page they asked for afterwards.
function signInUrl(request: NextRequest): URL {
    const page = `${BASE_PATH}${request.nextUrl.pathname}${request.nextUrl.search}`
    return new URL(`${BASE_PATH}/auth?returnUrl=${encodeURIComponent(page)}`, request.url)
}

function endSession(request: NextRequest): NextResponse {
    // The sign-in page itself just loads without the cookie; redirecting it to itself could loop.
    const response = request.nextUrl.pathname.startsWith('/auth') ? NextResponse.next() : NextResponse.redirect(signInUrl(request))
    for (const cookie of clearedSessionCookies()) response.headers.append('Set-Cookie', cookie)
    return response
}

export async function proxy(request: NextRequest) {
    if (request.nextUrl.pathname === '/auth' && request.nextUrl.searchParams.has('claim_token')) {
        const url = new URL(`${BASE_PATH}/auth`, request.url)
        url.searchParams.set('returnUrl', `${BASE_PATH}/organizations?claim_token=${encodeURIComponent(request.nextUrl.searchParams.get('claim_token') ?? '')}`)
        return NextResponse.redirect(url)
    }
    // NextURL strips next.config's basePath. Keep the public exception exact so
    // similarly named routes still require a dashboard session.
    if (request.nextUrl.pathname === '/claim') return NextResponse.next()

    const authData = sessionToken({ [sessionCookie]: request.cookies.get(sessionCookie)?.value })
    const pathname = request.nextUrl.pathname
    // An organization page's membership check also rejects an ended session, so it needs no separate check.
    const checksOrganization = !!authData && pathname.startsWith('/organizations') && pathname !== '/organizations'
        && pathname !== '/organizations/list' && !pathname.includes('/_next/data/')

    // Without an answer the page still loads and reports DashboardAPI errors itself, rather than a bare error page.
    let sessionUnknown = false
    if (authData && !checksOrganization) {
        try {
            const check = await fetch(`${dashboardApi()}/api/auth/me`, {
                headers: { Authorization: `Bearer ${authData}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) })
            if (check.status === 401) return endSession(request)
            sessionUnknown = !check.ok
        } catch (e) {
            console.error(e)
            sessionUnknown = true
        }
    }

    if (checksOrganization) {
        try {
            const uri = dashboardApi()

            const pathnameArray = pathname.split('/')
            let orgSlug: string | undefined
            try {
                orgSlug = pathnameArray[2] ? decodeURIComponent(pathnameArray[2]) : undefined
            } catch {
                return NextResponse.redirect(new URL(`${BASE_PATH}/organizations`, request.url))
            }

            const res = await fetch(`${uri}/api/organizations`, {
                method: 'GET', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
                headers: { 'Authorization': `Bearer ${authData}` },
            })

            if (res.status === 401) return endSession(request)
            // DashboardAPI still checks membership on every request; an unknown answer leaves the page to report it.
            if (!res.ok) return NextResponse.next()

            const jsonResponse: ApiResponse<Organization[]> = await res.json()
            const currentOrg = jsonResponse?.data?.some(o => o.name.toLowerCase() === orgSlug?.toLowerCase())

            if (!currentOrg) {
                return NextResponse.redirect(new URL(`${BASE_PATH}/organizations`, request.url))
            }
        }
        catch (e) {
            console.error(e)
        }
    }

    const pendingSocialSignIn = request.nextUrl.pathname === '/auth'
        && request.nextUrl.searchParams.get('social') === 'pending'
    // An unconfirmed session stays on the sign-in page, so the user can sign in again.
    if (authData && request.nextUrl.pathname.startsWith('/auth') && !pendingSocialSignIn && !sessionUnknown) {
        const returnUrl = request.nextUrl.searchParams.get('returnUrl')
        return NextResponse.redirect(new URL(authReturnUrl(returnUrl, BASE_PATH), request.url))
    }

    if (!authData && !request.nextUrl.pathname.startsWith('/auth')) {
        return NextResponse.redirect(signInUrl(request))
    }

    if (request.nextUrl.pathname === '/') {
        return authData ? NextResponse.redirect(new URL(`${BASE_PATH}/organizations`, request.url)) : NextResponse.redirect(new URL(`${BASE_PATH}/auth`, request.url))
    }

    return NextResponse.next()
}

export const config = {
    matcher: ['/','/((?!api|_next/static|_next/image|_next/data|favicon/|favicon.ico).*)']
}
