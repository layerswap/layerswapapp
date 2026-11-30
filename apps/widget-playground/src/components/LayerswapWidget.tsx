"use client";
import { FC, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { LayerswapConnect } from '@layerswap/ui-kit';
import { WidgetFrame } from '@layerswap/ui-kit/internal';
import { LayerswapProvider, Swap, WidgetLoading } from '@layerswap/widget';
import { DepositComponent, DepositLoading } from '@layerswap/widget/deposit';

import { useWidgetContext } from '@/context/ConfigContext';
import { useSettingsState } from '@/context/settings';
import { getDefaultProviders } from '@layerswap/wallets';

const walletConnectConfigs = {
    projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '',
    name: 'Layerswap',
    description: 'Layerswap App',
    url: 'https://layerswap.io/app/',
    icons: ['https://www.layerswap.io/app/symbol.png']
}

const LayerswapWidget: FC = () => {
    const { widgetRenderKey, showLoading, config, initialValues, widgetType, depositProps, connectMode } = useWidgetContext();
    const settings = useSettingsState();

    const defaultWalletProviders = useMemo(() => getDefaultProviders({
        walletConnect: walletConnectConfigs,
        ton: {
            tonApiKey: process.env.NEXT_PUBLIC_TON_API_KEY || '',
            manifestUrl: 'https://layerswap.io/app/tonconnect-manifest.json'
        }
    }), [])

    if (widgetType === 'connect') {
        if (!settings?.networks?.length) return null;
        return (
            <ConnectArea
                key={widgetRenderKey}
                mode={connectMode}
                chains={settings.networks}
                walletProviders={defaultWalletProviders}
                theme={config.theme}
            />
        );
    }

    return (
        <div
            key={widgetRenderKey}
            className="flex items-center justify-center min-h-screen w-full place-self-center">
            <div className={`h-full rounded-xl mx-auto ${widgetType == 'deposit' && depositProps.mode === 'button' ? 'w-fit' : 'w-full'}`}>
                <LayerswapProvider
                    walletProviders={defaultWalletProviders}
                    config={{
                        apiKey: process.env.NEXT_PUBLIC_LAYERSWAP_API_KEY as string,
                        version: process.env.NEXT_PUBLIC_API_VERSION as 'mainnet' | 'testnet',
                        settings,
                        theme: config.theme,
                        initialValues
                    }}
                >
                    {
                        showLoading
                            ? widgetType === 'deposit'
                                ? <DepositLoading />
                                : <WidgetLoading />
                            : widgetType === 'deposit'
                                ? <DepositComponent {...depositProps} />
                                : <Swap />
                    }
                </LayerswapProvider>
            </div>
        </div>
    );
};

const CONNECT_FRAME_ID = 'connect-playground-widget';

// In drawer mode the drawer slides up inside the widget card, as in Layerswap.
const ConnectArea: FC<Omit<ComponentProps<typeof LayerswapConnect>, 'container' | 'version'>> = (props) => {
    const [container, setContainer] = useState<HTMLElement | null>(null);
    useEffect(() => {
        setContainer(props.mode === 'drawer' ? document.getElementById(CONNECT_FRAME_ID) : null);
    }, [props.mode]);

    const connect = (
        <LayerswapConnect
            {...props}
            version={process.env.NEXT_PUBLIC_API_VERSION as 'mainnet' | 'testnet'}
            container={props.mode === 'drawer' ? container : undefined}
        />
    );

    return (
        <div className="flex items-center justify-center min-h-screen w-full">
            <div className="w-full max-w-md">
                {props.mode === 'drawer' ? (
                    <div className="layerswap-styles h-160" style={{ backgroundColor: 'transparent', overflow: 'visible' }}>
                        <WidgetFrame id={CONNECT_FRAME_ID}>
                            <div className="w-full pt-4">{connect}</div>
                        </WidgetFrame>
                    </div>
                ) : connect}
            </div>
        </div>
    );
};

export default LayerswapWidget
