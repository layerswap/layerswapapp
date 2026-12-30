import { useTranslation } from "@layerswap/ui-kit/localization"
import { FC } from "react"
import Clock from "@/components/Icons/Clock"
import { formatVerboseHms, parseHmsString } from "@/components/utils/formatTime"

type Props = {
    avgCompletionTime: string | undefined
}

/** Body of the confirmation shown before starting a swap on a very slow route (see `routeSpeed.ts`). */
const SlowRouteNote: FC<Props> = ({ avgCompletionTime }) => {
    const t = useTranslation()
    const parts = parseHmsString(avgCompletionTime)
    const estimate = parts ? formatVerboseHms(parts, t) : undefined

    return (
        <div className="flex flex-col items-center gap-4 mt-2 w-full">
            <div className="h-24 w-24 rounded-2xl bg-error-background flex items-center justify-center">
                <Clock className="h-12 w-12 text-error-foreground" />
            </div>
            <div className="text-center max-w-xs space-y-1">
                <p className="text-2xl">{t("Longer transfer time")}</p>
                <p className="text-secondary-text">
                    {estimate ? (
                        <>
                            {t("Estimated transfer time")} <span className="text-error-foreground">{estimate}</span>.
                        </>
                    ) : t("This route takes longer than usual to complete.")}{' '}
                    {t("Actual timing may vary depending on network conditions.")}
                </p>
            </div>
        </div>
    )
}

export default SlowRouteNote
