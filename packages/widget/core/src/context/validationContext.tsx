import React, { createContext, useMemo, ReactNode, useEffect } from 'react';
import { widgetTelemetry } from '@/lib/widgetTelemetry';
import { useFormikContext } from 'formik';
import { useInitialSettings } from './settings';
import { transformFormValuesToQuoteArgs, useQuoteData } from '@/hooks/useFee';
import { resolveFormValidation } from '@/hooks/useFormValidation';
import { useRouteValidation } from '@/hooks/useRouteValidation';
import { useSwapDataState } from './swap';
import { useSelectedAccount } from './swapAccounts';
import { SwapFormValues } from '@/components/Pages/Swap/Form/SwapFormValues';
import { useSlippageStore } from '@/stores';
import { useAutoSlippageTest } from '@/hooks/useAutoSlippageTest';
import { useUsdModeStore } from '@/stores/usdModeStore';
import { isDepositAddressFlow } from '@/helpers/swapFlow';

export interface ValidationDetails {
    title?: string;
    type?: string;
    icon?: React.ReactNode;
}

interface ValidationContextType {
    formValidation: {
        code?: string;
        message: string;
    };
    routeValidation: {
        message: string;
        details: ValidationDetails;
    };
    autoSlippageWouldWork: boolean;
    isTestingAutoSlippage: boolean;
}

const defaultContext: ValidationContextType = {
    formValidation: { message: '' },
    routeValidation: { message: '', details: {} },
    autoSlippageWouldWork: false,
    isTestingAutoSlippage: false,
};

const ValidationContext = createContext<ValidationContextType>(defaultContext);

export const ValidationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { values } = useFormikContext<SwapFormValues>();
    const initialSettings = useInitialSettings();
    const { sameAccountNetwork } = initialSettings
    const { swapId } = useSwapDataState()
    const selectedSourceAccount = useSelectedAccount("from", values.from?.name);
    const depositAddressFlow = isDepositAddressFlow(values.depositMethod);
    const quoteArgs = useMemo(() => transformFormValuesToQuoteArgs(depositAddressFlow ? { ...values, amount: undefined } : values), [values, depositAddressFlow]);
    const quoteRefreshInterval = !!swapId ? 0 : undefined;
    const { minAllowedAmount, maxAllowedAmount, minAllowedAmountInUsd, maxAllowedAmountInUsd, quoteError, limitsError, quote, isQuoteLoading, isDebouncing } = useQuoteData(quoteArgs, { refreshInterval: quoteRefreshInterval, skipLimits: depositAddressFlow });

    // Fall back to the limits error only when there are no usable limits at all, so a transient revalidation failure doesn't override a working quote
    const routeError = quoteError ?? ((minAllowedAmount == undefined && maxAllowedAmount == undefined) ? limitsError : undefined);

    const { autoSlippage } = useSlippageStore();
    const quoteErrorCode = quoteError?.response?.data?.error?.code || quoteError?.code;
    const shouldTestAutoSlippage = !autoSlippage && !quote && !depositAddressFlow && !!values.amount && Number(values.amount) > 0 && !!values.from && !!values.to && !quoteErrorCode && !(isQuoteLoading || isDebouncing);
    const { autoSlippageWouldWork, isTestingAutoSlippage } = useAutoSlippageTest({ values, shouldTest: shouldTestAutoSlippage });

    const routeValidation = useRouteValidation(routeError, !!quote, isQuoteLoading || isDebouncing, autoSlippageWouldWork);

    const isUsdMode = useUsdModeStore(s => s.isUsdMode);

    const formValidation = resolveFormValidation({
        values,
        maxAllowedAmount,
        minAllowedAmount,
        minAllowedAmountInUsd,
        maxAllowedAmountInUsd,
        isUsdMode,
        sourceAddress: selectedSourceAccount?.address,
        sameAccountNetwork,
        quoteError: routeError,
    })

    const validationCode = formValidation.code
    useEffect(() => {
        widgetTelemetry.validation(validationCode)
    }, [validationCode])

    const value = useMemo(
        () => ({
            formValidation,
            routeValidation,
            autoSlippageWouldWork,
            isTestingAutoSlippage,
        }),
        [formValidation, routeValidation, autoSlippageWouldWork, isTestingAutoSlippage]
    );

    return <ValidationContext.Provider value={value}>{children}</ValidationContext.Provider>;
};

export const useValidationContext = () => React.useContext(ValidationContext);
