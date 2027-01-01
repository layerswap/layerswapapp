import { english, type Translator } from "@layerswap/ui-kit/localization"
import { NetworkType, type Network, type WalletErrorReasonCode } from '@layerswap/widget-types';
import type { WalletMessageProps } from './Message';

export const walletDisconnectedMessage: WalletMessageProps = {
    status: 'error',
    header: 'Wallet disconnected',
    details: 'Open your wallet and reconnect it to continue.',
};

/** Recovery copy for recognized request failures; raw provider details stay in telemetry. */
export function walletErrorMessage(
    reason: WalletErrorReasonCode,
    network: Network,
    t: Translator = english,
): WalletMessageProps | undefined {
    const networkName = network.display_name || t("the selected network");
    switch (reason) {
        case 'unauthorized':
            return {
                status: 'error',
                header: t("Wallet permission needed"),
                details: t("Reconnect your wallet with the selected account on {network}, then try again.", { network: networkName }),
            };
        case 'network_error': {
            const header = t("Network connection failed");
            if (network.type !== NetworkType.EVM) {
                return {
                    status: 'error',
                    header,
                    details: t("The wallet request on {network} failed because of a connection error. Check your internet connection and try again.", { network: networkName }),
                };
            }
            return {
                status: 'error',
                header,
                details: network.display_name
                    ? t("Your wallet couldn’t reach the RPC endpoint for {network}. In your wallet’s {network} network settings, select a working RPC URL and remove any others, then try again.", { network: networkName })
                    : t("Your wallet couldn’t reach the RPC endpoint. In your wallet’s network settings, select a working RPC URL and remove any others, then try again."),
            };
        }
        case 'internal_rpc_error':
            return {
                status: 'error',
                header: t("Wallet request failed"),
                details: t("Your wallet or its network provider returned an error. Check your wallet for details before trying again."),
            };
        case 'wallet_disconnected':
            return walletDisconnectedMessage;
        case 'request_pending':
            return {
                status: 'pending',
                header: t("Request already pending"),
                details: t("Open your wallet and complete or reject the pending request before trying again."),
            };
        case 'timeout':
            return {
                status: 'error',
                header: t("Wallet response timed out"),
                details: t("Check your wallet for a pending request or submitted transaction before trying again."),
            };
        default:
            return undefined;
    }
}
