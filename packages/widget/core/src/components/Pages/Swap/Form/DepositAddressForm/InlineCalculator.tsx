import { FC } from "react";
import { useFormikContext } from "formik";
import { ArrowRight } from "lucide-react";
import NumFlowWithFallback from "@/components/Common/NumFlowWithFallback";
import { SwapFormValues } from "../SwapFormValues";
import { sanitizeAmount, useFeeEstimate } from "./useFeeEstimate";

/** Shows what a transfer of the typed amount would deliver. */
const InlineCalculator: FC = () => {
    const { values, setFieldValue } = useFormikContext<SwapFormValues>();
    const { amount, from, fromAsset, to, toAsset, destination_address } = values;

    const { receiveAmount, isLoading } = useFeeEstimate({
        amount,
        sourceNetwork: from,
        sourceToken: fromAsset,
        destinationNetwork: to,
        destinationToken: toAsset,
        destinationAddress: destination_address,
        refuel: false,
    });

    if (!from || !fromAsset || !to || !toAsset) return null;

    const handleChange = (raw: string) => {
        setFieldValue('amountMode', 'manual', false);
        setFieldValue('amount', sanitizeAmount(raw), true);
    };

    return (
        <div className="flex items-center gap-2 bg-secondary-500 rounded-xl px-4 py-3 text-sm">
            <label htmlFor="transfer-estimate" className="shrink-0 text-secondary-text">If you send</label>
            <div className="flex flex-1 min-w-0 items-center gap-1">
                <input
                    id="transfer-estimate"
                    inputMode="decimal"
                    autoComplete="off"
                    autoCorrect="off"
                    placeholder="0.00"
                    value={amount ?? ''}
                    onChange={(e) => handleChange(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent border-0 p-0 text-sm text-primary-text placeholder:text-secondary-text focus:outline-none focus:ring-0"
                />
                <span className="shrink-0 text-primary-text">{fromAsset.asset}</span>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-secondary-text" aria-hidden="true" />
            <div aria-live="polite" className={`flex flex-1 min-w-0 items-center justify-end gap-1 ${receiveAmount !== undefined ? 'text-primary-text' : 'text-secondary-text'} ${isLoading ? 'animate-pulse-stronger' : ''}`}>
                <span className="truncate">
                    {receiveAmount !== undefined ? (
                        <NumFlowWithFallback value={receiveAmount} trend={0} prefix="≈ " format={{ maximumFractionDigits: toAsset.precision || 2 }} />
                    ) : (
                        <span>0.00</span>
                    )}
                </span>
                <span className="shrink-0">{toAsset.asset}</span>
            </div>
        </div>
    );
};

export default InlineCalculator;
