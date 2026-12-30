import { useTranslation } from "@layerswap/ui-kit/localization"
import QuestionIcon from '@/components/Icons/Question';
import { SwapStatus } from '@layerswap/widget-types';
export function FailedView({
    status,
    onGetHelp,
    isDepositFlow = false,
}: {
    status: SwapStatus | undefined;
    onGetHelp?: () => void;
    isDepositFlow?: boolean;
}) {
    const t = useTranslation();
    return (
        <>
            <div>
                <div className="flex items-center gap-2">
                    <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-primary/20">
                        <QuestionIcon
                            className="h-7 w-7 text-primary"
                            aria-hidden="true"
                        />
                    </span>
                    <label className="block text-sm md:text-base text-primary-text font-medium">
                        {t("What's happening?")}
                    </label>
                </div>
                <div className="mt-4 text-xs md:text-sm text-primary-text">
                    {status == SwapStatus.Expired && (
                        <Expired
                            onGetHelp={onGetHelp}
                            isDepositFlow={isDepositFlow}
                        />
                    )}
                </div>
            </div>
        </>
    );
}
type Props = {
    onGetHelp?: () => void;
    isDepositFlow: boolean;
};

const Expired = ({ onGetHelp, isDepositFlow }: Props) => {
    const t = useTranslation();
    return (
        <div>
            <span className="text-md text-left text-xs md:text-sm text-primary-text">
                {t("The transfer wasn't completed during the allocated timeframe.")}
            </span>
            <span className="text-secondary-text">
                <span>{' '}{isDepositFlow
                    ? t("If you've already sent crypto for this deposit, your funds are safe,")
                    : t("If you've already sent crypto for this swap, your funds are safe,")}{' '}</span>
                <span
                    className="underline hover:cursor-pointer"
                    onClick={() => onGetHelp?.()}
                >
                    {t("please contact our support.")}
                </span>
            </span>
        </div>
    );
};
