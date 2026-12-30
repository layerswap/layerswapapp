import { isAmountPreset } from '@/lib/amountPresets';
import { Address } from '@/lib/address/Address';
import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { Form, FormikHelpers, useFormikContext } from "formik";
import { Partner } from "@/Models/Partner";
import ValidationError from "./SecondaryComponents/validationError";
import useWallet from "@/hooks/useWallet";
import SourcePicker from "@/components/Input/SourcePicker";
import DestinationPicker from "@/components/Input/DestinationPicker";
import { useInitialSettings } from "@/context/settings";
import { Widget } from "@/components/Widget/Index";
import { motion, useCycle } from "framer-motion";
import { useSettingsState } from "@/context/settings";
import { swapInProgress } from "@/components/utils/swapUtils";
import { ArrowUpDown } from "lucide-react";
import FormButton from "./SecondaryComponents/FormButton";
import { WalletConnectionProvider } from "@layerswap/wallet-core/types"
import { updateFormBulk } from "./updateForm";
import { transformFormValuesToQuoteArgs, useQuoteData } from "@/hooks/useFee";
import { useReportFormQuote } from "@/context/formQuote";
import { useValidationContext } from "@/context/validationContext";
import { useSwapDataState } from "@/context/swap";
import { useSelectedAccount } from "@/context/swapAccounts";
import QuoteDetails from "./FeeDetails";
import DepositMethodComponent from "./FeeDetails/DepositMethod";
import RefuelToggle from "./FeeDetails/Refuel";
import RefuelModal from "./FeeDetails/RefuelModal";
import { SwapFormValues } from "./SwapFormValues";
import { useCallbacks } from "@/context/callbackProvider";
import { Slippage } from "./FeeDetails/Slippage";
import useExchangeSource from "@/hooks/useExchangeSource";
import { reversedFunding } from "@/helpers/reversedFunding";

type Props = {
    partner?: Partner;
};

const NetworkForm: FC<Props> = ({ partner }) => {
    const [openRefuelModal, setOpenRefuelModal] = useState(false);
    const {
        values,
        setValues,
        isSubmitting,
        setFieldValue,
    } = useFormikContext<SwapFormValues>();

    const {
        to: destination,
        from: source,
        depositMethod
    } = values;

    const selectedSourceAccount = useSelectedAccount("from", source?.name);

    const { providers, wallets } = useWallet();
    const { provider: destinationProvider } = useWallet(destination, 'autofill');
    const address = values.destination_address;
    const connectedDestination = !!(destination && address && destinationProvider?.connectedWallets?.some(
        wallet => !wallet.isNotAvailable && wallet.addresses.some(a => Address.equals(a, address, destination))
    ));
    const quoteArgs = useMemo(() => transformFormValuesToQuoteArgs(values), [values]);
    const { swapId } = useSwapDataState()
    const quoteRefreshInterval = !!swapId ? 0 : undefined;
    const { minAllowedAmount, maxAllowedAmount, minAllowedAmountInUsd, maxAllowedAmountInUsd, isQuoteLoading: quoteLoading, quote, quoteTokenPrices } = useQuoteData(quoteArgs, { refreshInterval: quoteRefreshInterval });
    const isQuoteLoading = quoteLoading || (isAmountPreset(values.amountMode) && !!values.amountPresetPending);
    useReportFormQuote(quote?.quote);

    const toAsset = values.toAsset;
    const fromAsset = values.fromAsset;
    const { formValidation, autoSlippageWouldWork, isTestingAutoSlippage } = useValidationContext();
    const initialSettings = useInitialSettings();

    // A manual transfer accepts any amount within the limits, so an estimate is optional.
    const quoteRequired = depositMethod !== 'deposit_address' || Number(values.amount) > 0;
    const exchangeSourcePending = useExchangeSource();
    const isValid = !formValidation.message && !exchangeSourcePending;
    const error = formValidation.message;

    const { onFormChange } = useCallbacks()

    useEffect(() => {
        onFormChange(values);
    }, [values, onFormChange]);
    const shouldShowSlippage = autoSlippageWouldWork && !isTestingAutoSlippage;

    useEffect(() => {
        if (!connectedDestination || !source || !toAsset || !destination?.refuel_asset || toAsset.symbol === destination.refuel_asset) {
            setOpenRefuelModal(false);
            setFieldValue('refuel', false, true);
        }
    }, [toAsset, destination, source, fromAsset, connectedDestination]);

    const shouldConnectWallet = (source && source?.deposit_methods?.includes('wallet') && depositMethod !== 'deposit_address' && !selectedSourceAccount) || (!source && !wallets.length && depositMethod !== 'deposit_address');

    return (
        <>
            <DepositMethodComponent />
            <Form className="h-full grow flex flex-col flex-1 justify-between w-full gap-2">
                <Widget.Content>
                    <div className="w-full flex flex-col justify-between flex-1">
                        <div className='flex-col relative flex justify-between gap-2 w-full leading-4'>
                            {
                                !(initialSettings?.hideFrom && values?.from) && <SourcePicker
                                    minAllowedAmount={minAllowedAmount}
                                    maxAllowedAmount={maxAllowedAmount}
                                    minAllowedAmountInUsd={minAllowedAmountInUsd}
                                    maxAllowedAmountInUsd={maxAllowedAmountInUsd}
                                    fee={quote}
                                    quoteTokenPrices={quoteTokenPrices}
                                />
                            }
                            {
                                !initialSettings?.hideFrom && !initialSettings?.hideTo &&
                                <ValueSwapperButton
                                    values={values}
                                    setValues={setValues}
                                    providers={providers}
                                />
                            }
                            {
                                !(initialSettings?.hideTo && values?.to) && <DestinationPicker
                                    isFeeLoading={isQuoteLoading}
                                    fee={quote}
                                    partner={partner}
                                />
                            }
                        </div>
                        <div>
                            {
                                connectedDestination && destination?.refuel_asset && toAsset && toAsset.symbol !== destination.refuel_asset && !initialSettings.hideRefuel &&
                                <RefuelToggle
                                    quote={quote}
                                    onButtonClick={() => setOpenRefuelModal(true)}
                                />
                            }
                            {
                                shouldShowSlippage ? (
                                    <div className="mt-2 bg-secondary-500 rounded-xl">
                                        <Slippage quoteData={undefined} values={values} disableEditingBackground />
                                    </div>
                                ) : null
                            }
                            <ValidationError />
                            {
                                !autoSlippageWouldWork ? (
                                    <QuoteDetails swapValues={values} quote={quote?.quote} reward={quote?.reward} isQuoteLoading={isQuoteLoading} triggerClassnames="mt-2" />
                                ) : null
                            }
                        </div>
                    </div>
                </Widget.Content>
                <Widget.Footer showPoweredBy>
                    <FormButton
                        shouldConnectWallet={shouldConnectWallet}
                        values={values}
                        disabled={!isValid || isSubmitting || (quoteRequired && (!quote || isQuoteLoading))}
                        error={error}
                        isSubmitting={isSubmitting}
                        isQuoteLoading={isQuoteLoading}
                        partner={partner}
                    />
                </Widget.Footer >
                {connectedDestination && <RefuelModal
                    openModal={openRefuelModal}
                    setOpenModal={setOpenRefuelModal}
                    fee={quote}
                />}
            </Form>
        </>
    );
};

const ValueSwapperButton: FC<{ values: SwapFormValues, setValues: FormikHelpers<SwapFormValues>['setValues'], providers: WalletConnectionProvider[] }> = ({ values, setValues, providers }) => {
    const [animate, cycle] = useCycle(
        { rotateX: 0 },
        { rotateX: 180 }
    );

    const {
        sourceRoutes,
        destinationRoutes,
    } = useSettingsState()
    const initialSettings = useInitialSettings()

    const {
        to: destination,
        fromAsset: fromCurrency,
        toAsset: toCurrency,
        from: source,
    } = values

    const selectedSourceAccount = useSelectedAccount("from", source?.name);

    const valuesSwapper = useCallback(async () => {
        swapInProgress.current = true;

        const newFrom = sourceRoutes?.find(l => l.name === destination?.name)
        const newTo = destinationRoutes?.find(l => l.name === source?.name)
        const newFromToken = newFrom?.tokens.find(t => t.symbol === toCurrency?.symbol)
        const newToToken = newTo?.tokens.find(t => t.symbol === fromCurrency?.symbol)

        const destinationProvider = destination
            ? providers.find(p => p.autofillSupportedNetworks?.includes(destination?.name) && p.connectedWallets?.some(w => !w.isNotAvailable && w.addresses.some(a => a.toLowerCase() === values.destination_address?.toLowerCase())))
            : undefined

        const newDestinationProvider = newTo ? providers.find(p => p.autofillSupportedNetworks?.includes(newTo.name) && p.connectedWallets?.some(w => !w.isNotAvailable && w.addresses.some(a => a.toLowerCase() === selectedSourceAccount?.address?.toLowerCase())))
            : undefined
        const oldDestinationWallet = newDestinationProvider?.connectedWallets?.find(w => w.autofillSupportedNetworks?.some(n => n.toLowerCase() === newTo?.name.toLowerCase()) && w.addresses.some(a => a.toLowerCase() === values.destination_address?.toLowerCase()))
        const oldDestinationWalletIsNotCompatible = destinationProvider && (destinationProvider?.name !== newDestinationProvider?.name || !(newTo && oldDestinationWallet?.autofillSupportedNetworks?.some(n => n.toLowerCase() === newTo?.name.toLowerCase())))
        const destinationWalletIsAvailable = newTo ? newDestinationProvider?.connectedWallets?.some(w => w.autofillSupportedNetworks?.some(n => n.toLowerCase() === newTo.name.toLowerCase()) && w.addresses.some(a => a.toLowerCase() === selectedSourceAccount?.address?.toLowerCase())) : undefined
        const oldSourceWalletIsNotCompatible = destinationProvider && (selectedSourceAccount?.providerName !== destinationProvider?.name || !(newFrom && selectedSourceAccount?.walletWithdrawalSupportedNetworks?.some(n => n.toLowerCase() === newFrom.name.toLowerCase())))

        const changeDestinationAddress = newTo && (oldDestinationWalletIsNotCompatible || oldSourceWalletIsNotCompatible) && destinationWalletIsAvailable

        const newVales: SwapFormValues = {
            ...values,
            fromExchange: undefined,
            from: newFrom,
            to: newTo,
            fromAsset: newFromToken,
            toAsset: newToToken,
            destination_address: values.destination_address,
            depositMethod: undefined
        }

        if (changeDestinationAddress) {
            newVales.destination_address = selectedSourceAccount?.address
        } else {
            newVales.destination_address = oldDestinationWalletIsNotCompatible ? undefined : values.destination_address
        }
        Object.assign(newVales, reversedFunding(values, newVales, initialSettings))

        await updateFormBulk(newVales, true, setValues)

        swapInProgress.current = false;

    }, [values, sourceRoutes, destinationRoutes, selectedSourceAccount, initialSettings])

    return (
        <button
            type="button"
            aria-label="Reverse the source and destination"
            data-ls-action="reverse_direction"
            onClick={() => { cycle(); valuesSwapper(); }}
            className="navigation-focus-border-primary-md hover:text-primary-text text-secondary-text absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 rounded-lg duration-200 transition">
            <motion.div
                animate={animate}
                transition={{ duration: 0.3 }}
                style={{ pointerEvents: 'none' }}
                tabIndex={-1}
            >
                <ArrowUpDown className="w-7 h-auto p-1 bg-secondary-300 hover:bg-secondary-200 rounded-lg" />
            </motion.div>
        </button>
    )
}

export default NetworkForm;
