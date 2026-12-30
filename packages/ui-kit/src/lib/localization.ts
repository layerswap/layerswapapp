'use client'

import { createContext, useContext } from 'react'

export type Locale = 'en' | 'ru'
export type Translator = (message: string, values?: Record<string, string | number | undefined>) => string

// English source messages double as keys. Substitute once so user-supplied
// values (including braces and dollar signs) are always treated as plain text.
export function createTranslator(messages: Readonly<Record<string, string>>): Translator {
    return (message, values) => {
        const template = Object.prototype.hasOwnProperty.call(messages, message) ? messages[message] : message
        if (!values) {
            return template
        }
        return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''))
    }
}

export const english = createTranslator({})

interface Localization {
    locale: Locale
    t: Translator
    onLocaleChange?: (locale: Locale) => void
}

// Hosts without localization keep the original English UI and menu.
const LocalizationContext = createContext<Localization>({ locale: 'en', t: english })
export const LocalizationProvider = LocalizationContext.Provider

export function useLocalization() {
    return useContext(LocalizationContext)
}

export function useTranslation() {
    return useLocalization().t
}
