import { useTranslation } from "@layerswap/ui-kit/localization"
import { FC } from 'react'

type NoMatchesProps = { onClear: () => void }

const NoMatches: FC<NoMatchesProps> = ({ onClear }) => {
    const t = useTranslation()
    return (
        <div className="w-full flex flex-col items-center justify-center py-16 text-center">
            <p className="text-secondary-text text-base">{t("No swaps match your filters")}</p>
            <button
                type="button"
                onClick={onClear}
                className="mt-4 inline-flex items-center gap-1 text-sm text-primary-text bg-secondary-500 hover:bg-secondary-400 px-3 py-2 rounded-lg"
            >
                <span>{t("Clear filters")}</span>
            </button>
        </div>
    )
}

export default NoMatches
