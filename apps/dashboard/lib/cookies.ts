export function getCookie(name: string): string | undefined {
    if (typeof document === 'undefined') return undefined;
    const prefix = name + "=";
    const decoded = decodeURIComponent(document.cookie);
    const parts = decoded.split('; ');
    for (const part of parts) {
        if (part.indexOf(prefix) === 0) return part.substring(prefix.length);
    }
    return undefined;
}
