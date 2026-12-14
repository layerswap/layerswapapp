import AlertIcon from '@/components/Icons/AlertIcon';
import type { FC } from 'react';
export interface QuoteUpdatedProps {
    isBelowMin?: boolean;
    isPrecisionAdjustment?: boolean;
    limit: string;
    network: string | undefined;
    token: string | undefined;
}

export const QuoteUpdated: FC<QuoteUpdatedProps> = (props) => {
    const bound = props.isBelowMin ? 'Minimum' : 'Maximum';
    return (
        <div>
            <div className="p-3 bg-secondary-500 rounded-lg mb-3 w-fit mx-auto">
                <AlertIcon className="h-11 w-11" />
            </div>

            <h2 className="text-primary-text text-xl font-medium text-center mb-3">
                {props.isPrecisionAdjustment ? 'Adjust transfer amount' : `${bound} Amount Adjusted`}
            </h2>

            <p className="text-center text-secondary-text text-base mb-6">
                {props.isPrecisionAdjustment
                    ? `${props.token} supports fewer decimal places on ${props.network}. We’ll round your transfer down to ${props.limit} ${props.token}.`
                    : `The ${bound.toLowerCase()} amount you can send using ${props.network} is ${props.limit} ${props.token}. We’ll adjust your transfer to this limit to proceed.`}
            </p>
        </div>
    );
};
