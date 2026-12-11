const fallback = "/organizations"
/** The public "Chat with us" link signs the visitor in, then opens this page. */
export const chatPath = "/chat"

function allowedPath(pathname: string): boolean {
    return pathname === fallback || pathname.startsWith(`${fallback}/`) || pathname === chatPath || pathname === "/account/agent-access"
}

/** The page to open after sign-in, inside the app and without the base path, as Next's router expects. */
export function authReturnPath(value: unknown, basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""): string {
    if (typeof value !== "string" || /[\\\x00-\x1f]/.test(value)) return fallback
    const relative = basePath && value.startsWith(`${basePath}/`) ? value.slice(basePath.length) : value
    try {
        const url = new URL(relative, "https://dashboard.invalid")
        if (url.origin !== "https://dashboard.invalid" || !allowedPath(url.pathname)) {
            return fallback
        }
        if (decodeURIComponent(url.pathname).includes("\\")) return fallback
        return `${url.pathname}${url.search}${url.hash}`
    } catch {
        return fallback
    }
}

/** The same page as a full URL path, for redirects and browser navigation. */
export function authReturnUrl(value: unknown, basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""): string {
    return `${basePath}${authReturnPath(value, basePath)}`
}

/** Whether sign-in will continue to the support chat, so the sign-in page can say so. */
export function isChatReturn(value: unknown, basePath = process.env.NEXT_PUBLIC_APP_BASE_PATH || ""): boolean {
    return new URL(authReturnPath(value, basePath), "https://dashboard.invalid").pathname === chatPath
}
