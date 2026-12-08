"use client";
import { Context, createContext, Dispatch, FC, SetStateAction, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ThemeData, THEME_COLORS, LayerswapWidgetConfig, type DepositProps } from '@layerswap/widget';
import { InitialSettings } from '@layerswap/widget/types';
import type { LayerswapConnectMode } from '@layerswap/ui-kit';

export type WidgetType = 'swap' | 'deposit' | 'connect';
export type ConnectMode = LayerswapConnectMode;

export type PlaygroundDepositProps = Omit<DepositProps, 'partner'>;

const DEFAULT_DEPOSIT_PROPS: PlaygroundDepositProps = {
    mode: 'inline',
    showDestinationAddress: false,
    title: 'Deposit',
    buttonLabel: 'Deposit',
    actionButtonText: 'Deposit',
    defaultAmountUsd: 1,
    destination: { network: 'STARKNET_MAINNET', tokens: ['USDC'] },
    destinationAddress: '0x01837e50abe7B59bc3d0A57F09D80a0C34aAF1127b2c5E36b9E9b817030FF11b',
};

interface ContextType {
    themeData: ThemeData | undefined;
    themeName: string | undefined;
    widgetRenderKey: number;
    showLoading: boolean;
    showPanel: boolean;
    actionText: string;
    initialValues: InitialSettings
    config: LayerswapWidgetConfig;
    widgetType: WidgetType;
    depositProps: PlaygroundDepositProps;
    connectMode: ConnectMode;
    updateActionText: (val: string) => void;
    updateShowPanel: (val: boolean) => void;
    updateShowLoading: (val: boolean) => void;
    updateTheme: <K extends keyof ThemeData> (prop: K, value: ThemeData[K]) => void;
    updateWholeTheme: Dispatch<SetStateAction<{
        theme: ThemeData | undefined;
        themeName?: string | undefined;
    } | undefined>>
    updateInitialValues: <K extends keyof InitialSettings>(key: K, value: InitialSettings[K] | undefined) => void;
    updateWidgetType: (val: WidgetType) => void;
    updateDepositProp: <K extends keyof PlaygroundDepositProps>(key: K, value: PlaygroundDepositProps[K]) => void;
    updateDepositProps: Dispatch<SetStateAction<PlaygroundDepositProps>>;
    updateConnectMode: (val: ConnectMode) => void;
    resetData: () => void;
}

const WidgetContext = createContext<ContextType | undefined>(undefined);

export const ConfigProvider: FC<{ children: React.ReactNode }> = ({ children }) => {
    const [themeData, setThemeData] = useState<{ theme: ThemeData | undefined, themeName?: string | undefined } | undefined>({
        theme: {
            ...THEME_COLORS['default'],
        },
        themeName: 'default'
    });
    const [widgetRenderKey, setWidgetRenderKey] = useState(0);
    const [showLoading, setShowLoading] = useState(false);
    const [showPanel, setShowPanel] = useState(true);
    const [actionText, setActionText] = useState('');
    const [initialValues, setInitialSettings] = useState<InitialSettings>({});
    const [widgetType, setWidgetType] = useState<WidgetType>('deposit');
    const [depositProps, setDepositProps] = useState<PlaygroundDepositProps>(DEFAULT_DEPOSIT_PROPS);
    const [connectMode, setConnectMode] = useState<ConnectMode>('modal');
    const bumpWidgetKey = useCallback(() => {
        setWidgetRenderKey(prev => prev + 1);
    }, []);

    // Switching widgets remounts right away.
    const appliedWidgetType = useRef(widgetType);
    useEffect(() => {
        if (appliedWidgetType.current === widgetType) return;
        appliedWidgetType.current = widgetType;
        bumpWidgetKey();
    }, [widgetType, bumpWidgetKey]);

    // These apply only on mount: remount once editing pauses.
    const remountInputs = useMemo(
        () => ({ initialValues, destination: depositProps.destination }),
        [initialValues, depositProps.destination],
    );
    const appliedRemountInputs = useRef(remountInputs);
    useEffect(() => {
        if (appliedRemountInputs.current === remountInputs) return;
        const timer = setTimeout(() => {
            appliedRemountInputs.current = remountInputs;
            bumpWidgetKey();
        }, 300);
        return () => clearTimeout(timer);
    }, [remountInputs, bumpWidgetKey]);

    const resetData = useCallback(() => {
        setThemeData({
            theme: {
                ...THEME_COLORS['default'],
            },
            themeName: 'default'
        });
        setInitialSettings({});
        setShowLoading(false);
        setActionText('');
        setWidgetType('swap');
        setDepositProps(DEFAULT_DEPOSIT_PROPS);
        setConnectMode('modal');
    }, []);

    const updateTheme = useCallback(<K extends keyof ThemeData>(prop: K, value: ThemeData[K]) => {
        setThemeData((prev) => {
            const base: ThemeData = prev?.theme ?? THEME_COLORS['default'];
            return {
                ...prev,
                theme: {
                    ...base,
                    [prop]: value,
                },
            };
        });
    }, []);

    const updateInitialValues = useCallback(<K extends keyof InitialSettings>(key: K, value: InitialSettings[K] | undefined) => {
        setInitialSettings(prev => {
            if (value === undefined) {
                const { [key]: _, ...rest } = prev;
                return rest as InitialSettings;
            }
            return { ...prev, [key]: value };
        });
    }, []);

    const updateDepositProp = useCallback(<K extends keyof PlaygroundDepositProps>(key: K, value: PlaygroundDepositProps[K]) => {
        setDepositProps(prev => ({ ...prev, [key]: value }));
    }, []);

    const config: LayerswapWidgetConfig = useMemo(() => {
        return {
            theme: themeData?.theme,
            actionText,
            initialValues
        }
    }, [themeData, actionText, initialValues])

    const value = useMemo<ContextType>(() => ({
        themeData: themeData?.theme, themeName: themeData?.themeName, widgetRenderKey, showLoading, showPanel, actionText, initialValues, config,
        widgetType, depositProps, connectMode,
        updateTheme, updateWholeTheme: setThemeData, resetData, updateShowLoading: setShowLoading, updateShowPanel: setShowPanel, updateActionText: setActionText, updateInitialValues,
        updateWidgetType: setWidgetType, updateDepositProp, updateDepositProps: setDepositProps, updateConnectMode: setConnectMode,
    }), [themeData, widgetRenderKey, showLoading, showPanel, actionText, initialValues, config, widgetType, depositProps, connectMode, updateTheme, resetData, updateInitialValues, updateDepositProp]);

    return (
        <WidgetContext.Provider value={value}>
            <>
                {children}
            </>
        </WidgetContext.Provider>
    );
}

export function useWidgetContext() {
    const data = useContext(WidgetContext as Context<ContextType>);
    if (data === null) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return data;
}
