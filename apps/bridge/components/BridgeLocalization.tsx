import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { LocalizationProvider, createTranslator, english, type Locale } from '@layerswap/ui-kit/localization'
import { preferredLocale, saveLocale } from '../lib/i18n/preferences'
import { ru } from '../lib/i18n/ru'

const translators = { en: english, ru: createTranslator(ru) }

export default function BridgeLocalization({ children }: { children: ReactNode }) {
    // Cached HTML is shared across users. Read the preference after hydration.
    const [locale, setLocale] = useState<Locale>('en')
    useEffect(() => {
        setLocale(preferredLocale())
    }, [])

    useEffect(() => {
        document.documentElement.lang = locale
    }, [locale])

    const onLocaleChange = useCallback((next: Locale) => {
        setLocale(next)
        saveLocale(next)
    }, [])

    const value = useMemo(() => ({ locale, t: translators[locale], onLocaleChange }), [locale, onLocaleChange])
    return <LocalizationProvider value={value}>{children}</LocalizationProvider>
}
