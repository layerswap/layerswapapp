import type { Locale } from '@layerswap/ui-kit/localization'
import { getDateDifferenceString as englishDateDifference } from '@layerswap/utils/common'

export function getDateDifferenceString(date: Date, locale: Locale): string {
    if (locale === 'en') {
        return englishDateDifference(date)
    }

    const today = new Date().setHours(0, 0, 0, 0)
    const midnight = new Date(date).setHours(0, 0, 0, 0)
    const days = Math.round((midnight - today) / 86_400_000)
    if (!Number.isFinite(days) || days >= 0) {
        return ''
    }
    return `(${new Intl.RelativeTimeFormat(locale).format(days, 'day')})`
}
