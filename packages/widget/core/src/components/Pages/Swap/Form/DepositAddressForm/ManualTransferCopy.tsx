import { FC } from "react";
import type { Network, Token } from "@layerswap/widget-types";
import type { Exchange } from "@/Models/Exchange";
import { useDetailedQuote } from "@/hooks/useDetailedQuote";
import { formatMinimum } from "./helpers";

const TERMS_URL = "https://docs.layerswap.io/legal/terms-of-service";

type InstructionsProps = {
    sourceNetwork: Network;
    sourceToken: Token;
    minimum?: string | null;
}

/** The one sentence above the address. */
export const TransferInstructionsView: FC<InstructionsProps> = ({ sourceNetwork, sourceToken, minimum }) => (
    <p className="text-sm text-secondary-text">
        <span>{`Send ${sourceToken.asset} on ${sourceNetwork.display_name}.`}</span>
        {minimum ? <span>{` Minimum ${minimum}.`}</span> : null}
    </p>
);

type QuotedInstructionsProps = Omit<InstructionsProps, "minimum"> & {
    destinationNetwork: Network;
    destinationToken: Token;
    destinationAddress: string;
    refuel: boolean;
}

export const TransferInstructions: FC<QuotedInstructionsProps> = ({ destinationNetwork, destinationToken, destinationAddress, refuel, ...source }) => {
    // Same key as DepositQuoteDetails, so both read one request.
    const { detailedQuotes } = useDetailedQuote({
        sourceNetwork: source.sourceNetwork.name,
        sourceToken: source.sourceToken.symbol,
        destinationNetwork: destinationNetwork.name,
        destinationToken: destinationToken.symbol,
        destinationAddress,
        refuel,
        useDepositAddress: true,
    });

    return <TransferInstructionsView {...source} minimum={formatMinimum(detailedQuotes, source.sourceToken)} />;
};

export const TransferNotes: FC<{ exchange?: Pick<Exchange, "display_name"> }> = ({ exchange }) => (
    <div className="flex flex-col gap-1 text-xs text-secondary-text">
        {exchange ? <p>{`${exchange.display_name} deducts its withdrawal fee from what arrives.`}</p> : null}
        <p>You can close this page after sending. Your swap continues automatically.</p>
        <p>
            <span>By sending you agree to the </span>
            <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary-text">Terms</a>
        </p>
    </div>
);
