import { FC, useMemo, useState } from "react";
import { AppKitConnectButton, AppKitAccountButton } from '@reown/appkit/react'
import { Swap, DepositComponent, LayerswapProvider, LayerSwapSettings, ThemeData } from '@layerswap/widget'
import { createEVMProvider } from "@layerswap/wallet-evm"
import "@layerswap/widget/index.css"
import { createAppKit } from '@reown/appkit/react'
import { useAccount, WagmiProvider } from 'wagmi'
import { AppKitNetwork, arbitrum, base, mainnet, optimism } from '@reown/appkit/networks'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'

const queryClient = new QueryClient()

const projectId = '821ab14954640abd9a7974a70f74bc6c'

const metadata = {
    name: 'Layerswap Example',
    description: 'Layerswap Example',
    url: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
    icons: ['https://layerswap.io/app/symbol.png']
}
const networks: [AppKitNetwork, ...AppKitNetwork[]] = [mainnet, optimism, arbitrum, base]

const wagmiAdapter = new WagmiAdapter({
    networks,
    projectId,
    ssr: true
})

createAppKit({
    adapters: [wagmiAdapter],
    networks,
    projectId,
    metadata,
    enableWallets: true,
})

const PageComponent: FC<{ settings?: LayerSwapSettings }> = ({ settings }) => {
    return (
        <WagmiProvider config={wagmiAdapter.wagmiConfig}>
            <QueryClientProvider client={queryClient}>
                <Comp settings={settings} />
            </QueryClientProvider>
        </WagmiProvider>
    )
}

type WidgetType = "swap" | "deposit";

const Comp: FC<{ settings?: LayerSwapSettings }> = ({ settings }) => {
    const { address } = useAccount()
    // Memoize so the provider isn't recreated on every render (which would tear
    // down and re-init the wallet connection, disconnecting the active wallet).
    const walletProviders = useMemo(() => [createEVMProvider({ walletConnectConfigs: walletConnect, wagmiConfig: wagmiAdapter.wagmiConfig })], [])
    const [widgetType, setWidgetType] = useState<WidgetType>("swap");

    return <div className="h-screen flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-white text-center">Layerswap Widget with Reown Example</h1>
        <p className="text-gray-400 max-w-lg px-4 text-center">
            <span>This example demonstrates the Layerswap widget integration using Reown. For information on all available widget configurations, please refer to{' '}</span>
            <a href="https://docs.layerswap.io/introduction" target="_blank" rel="noopener noreferrer" className="text-pink-600 hover:no-underline underline">our documentation</a><span>.</span>
        </p>

        {
            address
                ? <AppKitAccountButton />
                : <AppKitConnectButton />
        }
        <WidgetSwitcher value={widgetType} onChange={setWidgetType} />
        <div className="w-[600px] mx-auto flex flex-col justify-center place-self-center h- rounded-lg">
            <LayerswapProvider
                config={{
                    settings,
                    theme: theme,
                    apiKey: 'm1jz5JMmndWbMmYLm5vcsHtpxQ35xGT2Z4xa+rp/i98GXVc1vhH7lvY0zbLMTdkD9BXw+HLUTku4H6VumEDogQ',
                    version: 'mainnet',
                    initialValues: {
                        toAsset: 'USDC',
                        lockTo: true,
                        lockAsset: true
                    },
                }}
                walletProviders={walletProviders}
            >
                {widgetType === "swap" ? (
                    <Swap />
                ) : (
                    <DepositComponent
                        destination={{ network: "ETHEREUM_MAINNET", tokens: ["USDC", "ETH"] }}
                        destinationAddress="0xB2029bbd8C1cBCC43c3A7b7fE3d118b0C57D7C31"
                    />
                )}
            </LayerswapProvider>
        </div>
    </div>
}

function WidgetSwitcher({
    value,
    onChange,
}: {
    value: WidgetType;
    onChange: (value: WidgetType) => void;
}) {
    return (
        <div className="flex items-center gap-1 p-1 rounded-lg bg-gray-800">
            {(["swap", "deposit"] as const).map((type) => (
                <button
                    key={type}
                    type="button"
                    onClick={() => onChange(type)}
                    className={`rounded-md px-6 py-1.5 text-sm font-medium capitalize transition-colors duration-200 ${
                        value === type ? "bg-pink-600 text-white" : "text-gray-400 hover:text-white"
                    }`}
                >
                    {type}
                </button>
            ))}
        </div>
    );
}

const theme: ThemeData = {
    buttonTextColor: '25, 22, 25',
    tertiary: '72, 74, 83',
    primary: {
        DEFAULT: '61, 134, 233',
        100: '222, 231, 252',
        200: '184, 207, 248',
        300: '143, 181, 243',
        400: '101, 157, 239',
        500: '61, 134, 233',
        600: '49, 110, 202',
        700: '38, 85, 171',
        800: '27, 61, 139',
        900: '18, 40, 107',
        text: '248, 250, 252',
    },
    secondary: {
        DEFAULT: '31, 32, 35',
        100: '99, 102, 111',
        200: '82, 85, 95',
        300: '63, 66, 74',
        400: '46, 49, 56',
        500: '31, 32, 35',
        600: '24, 26, 30',
        700: '19, 20, 24',
        800: '15, 16, 20',
        900: '10, 11, 14',
        text: '168, 170, 182',
    },
}

const walletConnect = {
    projectId: '28168903b2d30c75e5f7f2d71902581b',
    name: 'Layerswap Example',
    description: 'Layerswap Example',
    url: 'https://layerswap.io/app/',
    icons: ['https://layerswap.io/app/symbol.png']
}

export default PageComponent
