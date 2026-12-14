"use client"

import type { DepositWidgetProps, SupportedDestination } from '@layerswap/widget-js'
import { useMemo } from 'react'
import { widgetConfig } from '@/lib/widgetConfig'
import RemoteWidget from '../RemoteWidget'

// Keep the demo's existing destination: Armath Labs' public Solana wallet.
const DESTINATION: SupportedDestination = { network: 'SOLANA_MAINNET', tokens: ['USDC'] }
const DESTINATION_ADDRESS = '4bXib524TgeTs5qQ9nUr5JCyxVNTEaNMqCuwbUvR54FQ'
const WALLET_PROVIDERS: DepositWidgetProps['walletProvidersConfig'] = { include: ['evm'] }

type Props = Pick<DepositWidgetProps, 'mode' | 'title' | 'buttonLabel' | 'buttonClassName'>

const DepositWidget = ({ mode = 'inline', title = 'Deposit', buttonLabel, buttonClassName }: Props) => {
    const options = useMemo(() => ({
        mode,
        title,
        buttonLabel,
        buttonClassName,
        config: widgetConfig,
        walletProvidersConfig: WALLET_PROVIDERS,
        destination: DESTINATION,
        destinationAddress: DESTINATION_ADDRESS,
    }), [mode, title, buttonLabel, buttonClassName])

    return <RemoteWidget kind="deposit" options={options} />
}

export default DepositWidget
