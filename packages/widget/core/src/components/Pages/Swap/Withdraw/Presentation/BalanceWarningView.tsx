import InfoIcon from '@/components/Icons/InfoIcon';
import type { ReactNode } from 'react';
import { ErrorDisplay } from '../../Form/SecondaryComponents/validationError/ErrorDisplay';
import { ICON_CLASSES_WARNING } from '../../Form/SecondaryComponents/validationError/constants';

// A bridged token may have the same ticker but a different contract.
const usdcNetworks = [
    { chainId: '1', name: 'Ethereum', contract: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', gasToken: 'ETH', ethSwap: false, solanaBridge: true },
    { chainId: '8453', name: 'Base', contract: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', gasToken: 'ETH', ethSwap: true, solanaBridge: true },
    { chainId: '42161', name: 'Arbitrum', contract: '0xaf88d065e77c8cc2239327c5edb3a432268e5831', gasToken: 'ETH', ethSwap: true, solanaBridge: true },
    { chainId: '10', name: 'Optimism', contract: '0x0b2c639c533813f4aa9d7837caf62653d097ff85', gasToken: 'ETH', ethSwap: true, solanaBridge: true },
    { chainId: '43114', name: 'Avalanche', contract: '0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e', gasToken: 'AVAX', ethSwap: false, solanaBridge: true },
    { chainId: '137', name: 'Polygon', contract: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', gasToken: 'POL', ethSwap: false, solanaBridge: true },
    { chainId: '130', name: 'Unichain', contract: '0x078d782b760474a361dda0af3839290b0ef57ad6', gasToken: 'ETH', ethSwap: true, solanaBridge: false },
];

type FundingSource = { chainId: string | null; contract?: string | null; needsGas: boolean; hasEth: boolean };

function UsdcFundingOptions({ chainId, contract, needsGas, hasEth }: FundingSource) {
    const network = usdcNetworks.find(item =>
        item.chainId === chainId && item.contract === contract?.toLowerCase()
    );
    if (!network) return null;

    const showEthSwap = network.ethSwap && hasEth && !needsGas;
    if (!showEthSwap && !network.solanaBridge) {
        return null;
    }

    const slug = network.name.toLowerCase();
    return (
        <details className="mt-3 text-sm text-primary-text">
            <summary className="cursor-pointer">Get USDC on {network.name} via Bitpont</summary>
            <p className="my-2 text-xs text-secondary-text">
                Bitpont opens in a new tab and may charge fees. Check that the minimum received covers your shortfall.
                Verify the receiving address, then refresh your balance after USDC arrives in your {network.name} wallet.
            </p>
            {needsGas && (
                <p className="py-1">You also need {network.gasToken} for gas on {network.name}. Bridging USDC alone won’t cover it.</p>
            )}
            {showEthSwap && (
                <a className="block py-1 underline" href={`https://www.bitpont.com/swap/${slug}/eth/usdc/#swap-workspace`} target="_blank" rel="noopener noreferrer">
                    Swap ETH for USDC on {network.name}
                </a>
            )}
            {network.solanaBridge && (
                <>
                <a className="block py-1 underline" href={`https://www.bitpont.com/bridge/solana/usdc/${slug}/usdc/#bridgeTicket`} target="_blank" rel="noopener noreferrer">
                    Bridge USDC from Solana to {network.name}
                </a>
                <a className="block py-1 underline" href={`https://www.bitpont.com/bridge/evm-56/usdc/${slug}/usdc/#bridgeTicket`} target="_blank" rel="noopener noreferrer">
                    Bridge Binance-Peg USDC from BNB Smart Chain to {network.name}
                </a>
                </>
            )}
        </details>
    );
}

export function BalanceWarningView({
    amount,
    asset,
    requiredAmount,
    network,
    refreshing,
    funding,
    refreshButton,
}: {
    amount?: string | number;
    asset?: string;
    requiredAmount?: string | number;
    network?: string;
    refreshing?: boolean;
    funding?: FundingSource;
    refreshButton: ReactNode;
}) {
    return (
        <div role="status" className="rounded-2xl bg-secondary-400 p-4">
            <div className="flex items-center gap-2">
                <span aria-hidden="true" className="shrink-0">
                    <InfoIcon className={ICON_CLASSES_WARNING} />
                </span>
                <p className="text-base font-medium leading-5 text-primary-text">
                    Insufficient balance
                </p>
            </div>
            <div className="mt-4 min-w-0">
                {amount !== undefined && asset && (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <div className="min-w-0">
                            <dt className="text-xs leading-4 text-secondary-text">Your balance</dt>
                            <dd className={`mt-1 break-words text-sm font-medium leading-5 tabular-nums text-primary-text ${refreshing ? 'animate-pulse' : ''}`}>
                                {amount} {asset}
                            </dd>
                        </div>
                        {requiredAmount !== undefined && (
                            <div className="min-w-0 border-l border-secondary-300 pl-4">
                                <dt className="text-xs leading-4 text-secondary-text">Swap amount</dt>
                                <dd className="mt-1 break-words text-sm font-medium leading-5 tabular-nums text-primary-text">
                                    {requiredAmount} {asset}
                                </dd>
                            </div>
                        )}
                    </dl>
                )}
                <p className="mt-3 text-xs leading-4.5 text-secondary-text">
                    Add more {asset || 'funds'}{network ? ` on ${network}` : ''} to continue.
                </p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 [&>button]:flex-1">
                {refreshButton}
            </div>
            {funding && !refreshing && asset === 'USDC' ? (
                <UsdcFundingOptions key={funding.chainId} {...funding} />
            ) : null}
        </div>
    );
}

export function GasWarningView({ adjustButton, message }: { adjustButton: ReactNode, message?: string }) {
    return (
        <ErrorDisplay
            icon={<InfoIcon className="w-5 h-5 text-secondary-text" />}
            title="Insufficient balance for gas"
            message={message ?? "You need a small balance remaining to pay for gas."}
            action={adjustButton}
        />
    );
}
