import { displayUnits, tryParseUnits } from "@layerswap/utils";
import { useSelectedAccount } from "@/context/swapAccounts";
import { useSelectedSourceWallet } from "@/hooks/useSelectedSourceWallet";
import { useBalance } from "@/lib/balances/useBalance";
import { useMemo } from "react";
import { SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import { useUsdModeStore } from "@/stores/usdModeStore";
import { balanceToNumber } from "@/helpers/balanceHelper";
import { resolveTokenUsdPrice } from "@/helpers/tokenHelper";
import { formatUsd } from "@/components/utils/formatUsdAmount";
import { resolveGasWarning } from "@/lib/gases/resolveGasWarning";
import useSWRGas from "@/lib/gases/useSWRGas";
import { amountPresetSource, isAmountPreset, isWalletAmountFlow } from '@/lib/amountPresets';
import BalanceWarningTooltip from "@/components/Pages/Swap/Form/SecondaryComponents/ReserveGasNote";
import { QuoteTokenPrices } from "@/hooks/useFee";

const Balance = ({ values, direction, minAllowedAmount, maxAllowedAmount, quoteTokenPrices }: { values: SwapFormValues, direction: string, minAllowedAmount?: bigint, maxAllowedAmount?: bigint, quoteTokenPrices?: QuoteTokenPrices }) => {

    const { to, fromAsset: fromCurrency, toAsset: toCurrency, from, destination_address } = values
    const selectedSourceAccount = useSelectedAccount("from", from?.name);
    const sourceWallet = useSelectedSourceWallet(from ?? undefined);
    const isUsdMode = useUsdModeStore(s => s.isUsdMode);
    const isFromDirection = direction === 'from'
    const token = isFromDirection ? fromCurrency : toCurrency
    const network = isFromDirection ? from : to
    const address = isFromDirection ? selectedSourceAccount?.address : destination_address
    const { balances, isLoading, mutate } = useBalance(address, network, { refreshInterval: 20000, dedupeInterval: 20000 })

    const tokenBalance = useMemo(() => balances?.find(
        b => b?.network === network?.name && b?.token === token?.symbol
    ), [balances, network?.name, token?.symbol])
    const balanceAmount = tokenBalance?.amount
    const truncatedBalance = tokenBalance?.amount !== undefined ? displayUnits(tokenBalance.amount, tokenBalance.decimals, token?.precision) : ''
    const tokenPriceInUsd = useMemo(() =>
        quoteTokenPrices ? resolveTokenUsdPrice(token, quoteTokenPrices) : token?.price_in_usd,
        [token, quoteTokenPrices]
    )
    const displayedBalance = useMemo(() => {
        const balanceInUsd = isUsdMode && typeof tokenPriceInUsd === 'number' && tokenPriceInUsd > 0 && tokenBalance?.amount !== undefined
            ? formatUsd(balanceToNumber(tokenBalance) * tokenPriceInUsd)
            : undefined
        return balanceInUsd ?? truncatedBalance
    }, [isUsdMode, tokenPriceInUsd, tokenBalance, truncatedBalance])

    const livePreset = isFromDirection && isWalletAmountFlow(values) && isAmountPreset(values.amountMode)
        && values.amountPresetSource === amountPresetSource(from?.name, fromCurrency?.symbol, selectedSourceAccount?.id, selectedSourceAccount?.address)

    const amount = isFromDirection && fromCurrency ? tryParseUnits(values.amount, fromCurrency.decimals) : undefined
    const { gasData } = useSWRGas(isFromDirection ? address : undefined, from, fromCurrency, amount, sourceWallet, {
        enabled: isFromDirection && !livePreset,
    })
    const { outOfGas } = resolveGasWarning({
        network: from,
        token: fromCurrency,
        amount,
        balances,
        minAllowedAmount,
        maxAllowedAmount,
        gasData: livePreset ? values.amountPresetGas : gasData,
    })

    const insufficientBalance = balanceAmount !== undefined && amount !== undefined && balanceAmount < amount && values.depositMethod === 'wallet'

    if (!isLoading && !(network && token && tokenBalance))
        return null;

    return <div className="min-w-4/5 -top-px p-1 mx-2 relative rounded-b-lg text-center bg-secondary-400 py-0.5 text-xs text-secondary-text leading-[18px] font-normal">
        {
            isLoading ?
                <div className='h-[10px] w-fit px-4 inline-flex bg-gray-500 rounded-xs animate-pulse' />
                : !displayedBalance ?
                    <span>-</span>
                    : (network && token && displayedBalance) ?
                        insufficientBalance ?
                            <BalanceWarningTooltip
                                balance={displayedBalance}
                                title="Insufficient balance"
                                description={<span> <span>Tap</span> <span className="font-bold">Max</span> <span>to use your available balance, or refresh to check for new funds</span> </span>
                                }
                                onRefresh={mutate}
                            />
                            : isFromDirection && outOfGas ?
                                <BalanceWarningTooltip
                                    balance={displayedBalance}
                                    title="Insufficient balance for gas"
                                    description="Your total balance must cover the transfer amount + gas fee. Tap Max to calculate the limit."
                                />
                                : <span>{displayedBalance}</span>
                        : null
        }
    </div >
}

export default Balance
