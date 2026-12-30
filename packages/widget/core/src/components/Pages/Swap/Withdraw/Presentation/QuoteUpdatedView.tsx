import { useTranslation } from "@layerswap/ui-kit/localization"
import AlertIcon from '@/components/Icons/AlertIcon';
import type { FC } from 'react';
export interface QuoteUpdatedProps {
    isBelowMin?: boolean;
    minAllowedAmount: number | undefined;
    maxAllowedAmount: number | undefined;
    network: string | undefined;
    token: string | undefined;
}

export const QuoteUpdated: FC<QuoteUpdatedProps> = (props) => {
    const t = useTranslation()
    return (
        <div>
            <div className="p-3 bg-secondary-500 rounded-lg mb-3 w-fit mx-auto">
                <AlertIcon className="h-11 w-11" />
            </div>

            {/* Header */}
            <h2 className="text-primary-text text-xl font-medium text-center mb-3">
                {props.isBelowMin ? t("Minimum Amount Adjusted") : t("Maximum Amount Adjusted")}
            </h2>

            {/* Description */}
            <p className="text-center text-secondary-text text-base mb-6">
                {t(props.isBelowMin
                    ? "The minimum amount you can send using {network} is {amount} {token}. We’ll adjust your transfer to this limit to proceed."
                    : "The maximum amount you can send using {network} is {amount} {token}. We’ll adjust your transfer to this limit to proceed.", {
                    network: props.network,
                    amount: props.isBelowMin ? props.minAllowedAmount : props.maxAllowedAmount,
                    token: props.token,
                })}
            </p>
        </div>
    );
};
