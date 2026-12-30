import { useTranslation } from "@layerswap/ui-kit/localization"
import { RouteOff } from 'lucide-react';
import { useMemo } from 'react';
import { useInitialSettings } from '@/context/settings';
import { useFormikContext } from 'formik';
import { QuoteError } from './useFee';
import { useSelectedAccount } from '@/context/swapAccounts';
import { SwapFormValues } from '@/components/Pages/Swap/Form/SwapFormValues';
import { ICON_CLASSES_WARNING } from '@/components/Pages/Swap/Form/SecondaryComponents/validationError/constants';
import { isExtendedSourceNetwork } from '@/lib/extendedRoutes/registry';

interface ValidationDetails {
    title?: string;
    type?: string;
    icon?: React.ReactNode;
}

export function useRouteValidation(quoteError?: QuoteError, hasQuote?: boolean, _isQuoteLoading?: boolean, autoSlippageWouldWork?: boolean) {
    const t = useTranslation();
    const { values } = useFormikContext<SwapFormValues>();
    const { to, from, destination_address } = values;
    const selectedSourceAccount = useSelectedAccount("from", from?.name);
    const initialSettings = useInitialSettings();
    const quoteErrorCode = quoteError?.response?.data?.error?.code || quoteError?.code;
    const quoteErrorMessage = quoteError?.response?.data?.error?.message || quoteError?.message;
    let validationMessage: string = '';
    let validationDetails: ValidationDetails = {};

    if (!hasQuote && autoSlippageWouldWork) {
        validationDetails = { title: t("Route Unavailable"), type: 'warning', icon: <RouteOff className={ICON_CLASSES_WARNING} /> };
        validationMessage = t("This might be because of high slippage, try switching the slippage percentage to \"Auto\"");
    }

    if (((from?.name && from?.name.toLowerCase() === initialSettings.sameAccountNetwork?.toLowerCase()) || (to?.name && to?.name.toLowerCase() === initialSettings.sameAccountNetwork?.toLowerCase()))) {
        const network = from?.name.toLowerCase() === initialSettings.sameAccountNetwork?.toLowerCase() ? from : to;
        if ((selectedSourceAccount && destination_address && selectedSourceAccount?.address?.toLowerCase() !== destination_address?.toLowerCase())) {
            validationMessage = t("Transfers between {network} and other chains are only allowed within the same account. Please make sure you're using the same address on both source and destination.", { network: network?.display_name });
            validationDetails = { title: t("Action Needed"), type: 'warning', icon: <RouteOff className={ICON_CLASSES_WARNING} /> };
        }

        if (values.depositMethod === "deposit_address") {
            validationMessage = t("Manually transferring between {from} and {to} networks is not supported.", { from: from?.display_name, to: to?.display_name });
            validationDetails = { title: t("Manual Transfer is not supported"), type: 'warning', icon: <RouteOff className={ICON_CLASSES_WARNING} /> };
        }
    }

    if (quoteErrorCode === "QUOTE_REQUIRES_NO_DEPOSIT_ADDRESS" && !isExtendedSourceNetwork(from?.name)) {
        validationDetails = { title: t("Manual swapping is not supported"), type: 'warning', icon: <RouteOff className={ICON_CLASSES_WARNING} /> };
        validationMessage = t("Swaps via manual transfer are not supported for this route. Please select a wallet to send from.");
    }

    if (quoteErrorCode === "PRICE_IMPACT_TOO_HIGH") {
        validationDetails = { title: t("Price impact too high"), type: 'warning', icon: <RouteOff className={ICON_CLASSES_WARNING} /> };
        validationMessage = t("The price impact for this amount is too high to swap. Try a smaller amount.");
    }

    if (quoteErrorCode === "ROUTE_NOT_FOUND_ERROR" && quoteErrorMessage === "Rate not available") {
        validationDetails = { title: t("Rate not available"), type: 'warning', icon: <RouteOff className={ICON_CLASSES_WARNING} /> };
        validationMessage = t("A rate is not available for this route or amount.");
    }

    const value = useMemo(() => ({
        message: validationMessage,
        details: validationDetails
    }), [validationMessage, validationDetails]);

    return value
}
