import { useTranslation } from "@layerswap/ui-kit/localization"
import { FC } from 'react'

type ClearAllButtonProps = {
    onClick: () => void
}

const ClearAllButton: FC<ClearAllButtonProps> = ({ onClick }) => {
    const t = useTranslation()
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={t("Clear all filters")}
            title={t("Clear all filters")}
            className="shrink-0 inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm text-secondary-text hover:text-primary-text hover:bg-secondary-500 transition-colors"
        >
            <span>{t("Clear")}</span>
        </button>
    )
}

export default ClearAllButton
