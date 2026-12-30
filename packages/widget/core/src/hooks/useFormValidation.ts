import { english, type Translator } from "@layerswap/ui-kit/localization"
import { isAmountPreset } from '@/lib/amountPresets';
import { SwapFormValues } from '@/components/Pages/Swap/Form/SwapFormValues';
import { QuoteError } from './useFee';
import { Address } from '@/lib/address/Address';
import { floorUsd } from '@/components/utils/formatUsdAmount';
import { isDepositAddressFlow } from '@/helpers/swapFlow';
import { minimumAmountMessage } from '@/lib/amountMessages';

interface Params {
    values: SwapFormValues;
    minAllowedAmount: number | undefined,
    maxAllowedAmount: number | undefined,
    minAllowedAmountInUsd: number | undefined,
    maxAllowedAmountInUsd: number | undefined,
    isUsdMode: boolean,
    sourceAddress: string | undefined,
    sameAccountNetwork?: string | undefined,
    quoteError?: QuoteError,
    noExchangeWithdrawalRoute?: boolean
}

export const FORM_VALIDATION_ERROR_CODES = {
    ROUTE_NOT_FOUND: "ROUTE_NOT_FOUND",
    RATE_NOT_AVAILABLE: "RATE_NOT_AVAILABLE",
    PRICE_IMPACT_TOO_HIGH: "PRICE_IMPACT_TOO_HIGH",
    MIN_AMOUNT_ERROR: "MIN_AMOUNT_ERROR",
    MAX_AMOUNT_ERROR: "MAX_AMOUNT_ERROR",
    INVALID_AMOUNT: "INVALID_AMOUNT",
    NO_SOURCE_ROUTE: "NO_SOURCE_ROUTE",
    INVALID_DESTINATION_ADDRESS: "INVALID_DESTINATION_ADDRESS",
    ADDRESS_UPDATE_REQUIRED: "ADDRESS_UPDATE_REQUIRED",
    MANUAL_TRANSFER_UNSUPPORTED: "MANUAL_TRANSFER_UNSUPPORTED",
}


export function resolveFormValidation({ values, maxAllowedAmount, minAllowedAmount, minAllowedAmountInUsd, maxAllowedAmountInUsd, isUsdMode, sourceAddress, sameAccountNetwork, quoteError, noExchangeWithdrawalRoute }: Params, t: Translator = english): { message: string; code?: string } {
    let amount = values.amount ? Number(values.amount) : undefined;

    // Deposit address flow without exchange: no amount or exchange required
    const depositAddressFlow = isDepositAddressFlow(values.depositMethod, values.fromExchange);

    if (!depositAddressFlow && !values.from && !values.fromExchange) {
        return { message: t("Select source") };
    }
    if (!values.to) {
        return { message: t("Select destination") };
    }
    if (noExchangeWithdrawalRoute) {
        return { message: t("Route not found"), code: FORM_VALIDATION_ERROR_CODES.ROUTE_NOT_FOUND };
    }
    if (!depositAddressFlow && !values.fromExchange && !values.fromAsset) {
        return { message: t("Select source asset") };
    }
    if (!values.toAsset) {
        return { message: t("Select destination asset") };
    }
    if (!depositAddressFlow) {
        if (isAmountPreset(values.amountMode) && values.amountPresetError) return { message: t(values.amountPresetError) };
        if (amount === undefined || amount === 0 || isNaN(Number(amount))) {
            return { message: t("Enter an amount") };
        }
        if (amount < 0) {
            return { message: t("Can't be negative") };
        }
        if (maxAllowedAmount != undefined && amount > maxAllowedAmount) {
            // In USD mode, floor the USD limit so the displayed max stays within the actual limit
            const displayAmount = isUsdMode && maxAllowedAmountInUsd != undefined ? `$${floorUsd(maxAllowedAmountInUsd)}` : maxAllowedAmount;
            return { code: FORM_VALIDATION_ERROR_CODES.MAX_AMOUNT_ERROR, message: t("Max amount is {amount}", { amount: displayAmount }) };
        }
        if (minAllowedAmount != undefined && amount < minAllowedAmount) {
            return { code: FORM_VALIDATION_ERROR_CODES.MIN_AMOUNT_ERROR, message: minimumAmountMessage(minAllowedAmount, values.fromAsset, minAllowedAmountInUsd, isUsdMode, t) };
        }
        if (!/^[0-9]*[.,]?[0-9]*$/i.test(values.amount ?? '')) {
            return { message: t("Invalid amount"), code: FORM_VALIDATION_ERROR_CODES.INVALID_AMOUNT };
        }
    }
    if (depositAddressFlow) {
        if (!values.from || !values.fromAsset) {
            return { message: t("No source route available"), code: FORM_VALIDATION_ERROR_CODES.NO_SOURCE_ROUTE };
        }
        if (!values.destination_address) {
            return { message: t("Enter destination address") };
        }
    }

    if (values.to) {
        if (values.destination_address && !Address.isValid(values.destination_address, values.to)) {
            return { message: t("Enter a valid {network} address", { network: values.to?.display_name }), code: FORM_VALIDATION_ERROR_CODES.INVALID_DESTINATION_ADDRESS };
        }
    }

    if (!depositAddressFlow) {
        if (
            (values.from?.name && values.from?.name.toLowerCase() === sameAccountNetwork?.toLowerCase()) ||
            (values.to?.name && values.to?.name.toLowerCase() === sameAccountNetwork?.toLowerCase())
        ) {
            if (
                sourceAddress &&
                values.destination_address &&
                sourceAddress.toLowerCase() !== values.destination_address.toLowerCase()
            ) {
                return { message: t("Address update required"), code: FORM_VALIDATION_ERROR_CODES.ADDRESS_UPDATE_REQUIRED };
            }

            if (values.depositMethod === "deposit_address") {
                return { message: t("Manual Transfer is not supported"), code: FORM_VALIDATION_ERROR_CODES.MANUAL_TRANSFER_UNSUPPORTED };
            }
        }
    }

    return resolveQuoteError(quoteError, t) ?? { message: '' };
}

export function resolveQuoteError(quoteError?: QuoteError, t: Translator = english) {
    const quoteErrorCode = quoteError?.response?.data?.error?.code || quoteError?.code;
    const quoteErrorMessage = quoteError?.response?.data?.error?.message || quoteError?.message;
    if (quoteError && quoteErrorCode !== "QUOTE_REQUIRES_NO_DEPOSIT_ADDRESS") {
        if (quoteErrorCode === "PRICE_IMPACT_TOO_HIGH") {
            return { message: t("Price impact too high"), code: FORM_VALIDATION_ERROR_CODES.PRICE_IMPACT_TOO_HIGH };
        }
        if (quoteErrorCode === "ROUTE_NOT_FOUND_ERROR" && quoteErrorMessage === "Rate not available") {
            return { message: t("Rate not available"), code: FORM_VALIDATION_ERROR_CODES.RATE_NOT_AVAILABLE };
        }
        return { message: t("Route not found"), code: FORM_VALIDATION_ERROR_CODES.ROUTE_NOT_FOUND };
    }

}
