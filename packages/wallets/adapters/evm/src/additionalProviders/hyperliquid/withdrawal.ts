import type { WalletWithdrawal } from '@layerswap/widget-types';

export const hyperliquidWithdrawal: WalletWithdrawal = {
    id: 'hyperliquid',
    displayName: 'Hyperliquid',
    preparationLabel: 'Preparing balance',
    prepareTransfer(action, amount) {
        if (!action?.to_address) {
            throw new Error('No deposit address');
        }
        if (typeof amount !== 'bigint' || amount <= 0n) {
            throw new Error('No withdrawal amount');
        }
        return {
            depositAddress: action.to_address,
            amount,
            callData: '',
            ...(action.token ? { token: action.token } : {}),
        };
    },
};
