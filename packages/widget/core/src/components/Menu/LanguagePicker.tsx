import { useLocalization } from '@layerswap/ui-kit/localization'
import { Languages } from 'lucide-react'

export default function LanguagePicker() {
    const { locale, onLocaleChange, t } = useLocalization()
    if (!onLocaleChange) {
        return null
    }

    return (
        <div role="group" aria-label={t('Language')} className="flex items-center justify-between gap-2 rounded-xl bg-secondary-500 py-2 pl-4 pr-2 text-primary-text">
            <span className="flex items-center gap-4">
                <Languages aria-hidden="true" className="h-5 w-5" />
                {t('Language')}
            </span>
            <div className="flex rounded-lg bg-secondary-700 p-1">
                {(['en', 'ru'] as const).map(code => (
                    <button
                        key={code}
                        type="button"
                        lang={code}
                        aria-pressed={locale === code}
                        onClick={() => onLocaleChange(code)}
                        className="rounded-md px-2 py-1.5 text-secondary-text hover:text-primary-text aria-pressed:bg-secondary-400 aria-pressed:text-primary-text"
                    >
                        {code === 'en' ? 'English' : 'Русский'}
                    </button>
                ))}
            </div>
        </div>
    )
}
