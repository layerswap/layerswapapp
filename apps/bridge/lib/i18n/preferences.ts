import type { Locale } from '@layerswap/ui-kit/localization'

const storageKey = 'layerswap:locale'

export function preferredLocale(): Locale {
    try {
        const saved = localStorage.getItem(storageKey)
        if (saved === 'en' || saved === 'ru') {
            return saved
        }
    } catch {
        // An embedded page can have storage disabled.
    }
    return navigator.language?.split('-')[0].toLowerCase() === 'ru' ? 'ru' : 'en'
}

export function saveLocale(locale: Locale) {
    try {
        localStorage.setItem(storageKey, locale)
    } catch {
        // The current session can still switch languages.
    }
}
