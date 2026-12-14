import { GasFeeView } from './GasFeeView';
import { DetailedEstimatesView } from './DetailedEstimatesView';
import { ExtendedAddress } from '@layerswap/ui-kit/internal';
import { useSelectedAccount } from '@/context/swapAccounts';
import { isGaslessCapableRoute } from '@/helpers/gasless';
import { resolveTokenUsdPrice } from '@/helpers/tokenHelper';
import useWallet from '@/hooks/useWallet';
import { Address } from '@/lib/address/Address';
import { QuoteReward, SwapQuote } from '@/lib/apiClients/layerSwapApiClient';
import useSWRGas from '@/lib/gases/useSWRGas';
import useSWRNftBalance from '@/lib/nft/useSWRNftBalance';
import { useGaslessPreferenceStore } from '@/stores/gaslessPreferenceStore';
import { baseUnitsToNumber, formatUnits, tryParseUnits } from '@layerswap/utils';
import { FC } from 'react';
import type { SwapValues } from '..';
import { Slippage } from '../Slippage';

type DetailedEstimatesProps = {
    quote: SwapQuote | undefined;
    reward?: QuoteReward;
    swapValues: SwapValues;
    variant?: 'base' | 'extended';
    enabled?: boolean;
};

export const DetailedEstimates: FC<DetailedEstimatesProps> = ({
    quote,
    reward,
    swapValues: values,
    variant,
    enabled = true,
}) => {
    const shouldCheckNFT =
        reward?.campaign_type === 'for_nft_holders' &&
        reward?.nft_contract_address;
    const {
        balance: nftBalance,
        isLoading,
        error,
    } = useSWRNftBalance(
        values.destination_address || '',
        values.to,
        reward?.nft_contract_address || '',
        { enabled: enabled && !!shouldCheckNFT },
    );

    const showReward = !(
        !reward ||
        !values.destination_address ||
        (shouldCheckNFT &&
            (isLoading || error || nftBalance === undefined || nftBalance <= 0))
    );
    return (
        <DetailedEstimatesView
            quote={quote}
            reward={reward}
            values={values}
            variant={variant}
            showReward={showReward}
            gasFee={<GasFee values={values} quote={quote} enabled={enabled} />}
            slippage={<Slippage quoteData={quote} values={values} />}
            tokenAddress={
                values.fromAsset?.contract &&
                values.from &&
                Address.isValid(values.fromAsset.contract, values.from) ? (
                    <ExtendedAddress
                        address={values.fromAsset.contract}
                        network={values.from}
                        showDetails={false}
                        shouldShowChevron={false}
                    />
                ) : undefined
            }
        />
    );
};

export function useQuoteGas(values: SwapValues, quote: SwapQuote | undefined, enabled: boolean) {
    const network = values.fromExchange ? undefined : values.from;
    const account = useSelectedAccount('from', network?.name);
    const { wallets } = useWallet(network, 'withdrawal');
    const wallet = wallets.find(w => w.id === account?.id);

    // Both fee rows use the withdrawal controller's estimate, including while it loads.
    const draftAmount = !values.gasEstimate && network && account?.address && values.fromAsset
        ? tryParseUnits(values.amount, values.fromAsset.decimals ?? 18)
        : undefined;
    const hasDraft = draftAmount !== undefined && draftAmount > 0n;
    const draftGas = useSWRGas(
        account?.address,
        network,
        values.fromAsset,
        draftAmount,
        wallet,
        { enabled: enabled && hasDraft },
    );
    // A compact row can finish collapsing with its cached fee. An incomplete draft cannot.
    const { gasData, isGasLoading } = values.gasEstimate ?? (
        hasDraft ? draftGas : { gasData: undefined, isGasLoading: false }
    );
    const gasTokenPriceInUsd = resolveTokenUsdPrice(gasData?.token, quote);
    const gasFeeInUsd = gasData && gasTokenPriceInUsd
        ? baseUnitsToNumber(gasData.gas, gasData.token.decimals) * gasTokenPriceInUsd
        : null;
    const gaslessEnabled = useGaslessPreferenceStore(s => s.gaslessEnabled);
    const isGaslessCapable = isGaslessCapableRoute({
        depositMethod: values.depositMethod,
        supportsGaslessDeposit: values.fromAsset?.supports_gasless_deposit,
        sourceTokenContract: values.fromAsset?.contract,
        gaslessStandard: values.fromAsset?.gasless_standard,
        sourceIsSupported: !!network && wallet?.asSourceSupportedNetworks?.includes(network.name),
        sourceAddress: account?.address,
    });
    return { gasData, gasFeeInUsd, isGasLoading, isGaslessCapable, gaslessEnabled };
}

export const GasFee = ({
    values,
    quote,
    enabled = true,
}: {
    values: SwapValues;
    quote: SwapQuote | undefined;
    enabled?: boolean;
}) => {
    const { gasData, gasFeeInUsd, isGasLoading, isGaslessCapable, gaslessEnabled } = useQuoteGas(values, quote, enabled);
    const setGaslessEnabled = useGaslessPreferenceStore(s => s.setGaslessEnabled);
    return (
        <GasFeeView
            gasFeeInUsd={gasFeeInUsd}
            gas={gasData && formatUnits(gasData.gas, gasData.token.decimals)}
            gasCurrencyName={gasData?.token.asset}
            isGasLoading={isGasLoading}
            isGaslessCapable={isGaslessCapable}
            gaslessEnabled={gaslessEnabled}
            setGaslessEnabled={setGaslessEnabled}
        />
    );
};
