'use client';
import React, { Context, FC, useEffect, useState } from 'react'
import { isInIframe } from '@layerswap/utils/common'
import { LayerSwapAppSettings } from '../Models/LayerSwapAppSettings';
import { InitialSettings } from '../Models/InitialSettings';

export interface SettingsContextValue {
  settings: LayerSwapAppSettings;
  initialSettings: InitialSettings;
  isEmbedded: boolean;
}

export const SettingsStateContext = React.createContext<SettingsContextValue | null>(null);

export const SettingsProvider: FC<{
  initialLayerswapData: LayerSwapAppSettings,
  initialSettings?: InitialSettings,
  children?: React.ReactNode
}> = ({ children, initialLayerswapData, initialSettings: initialSettings = {} }) => {
  const value: SettingsContextValue = {
    settings: initialLayerswapData,
    initialSettings: mapManualTransferEntry(mapLegacySettings(initialSettings), initialLayerswapData),
    isEmbedded: false,
  };

  const [embedded, setEmbedded] = useState<boolean>(false)
  useEffect(() => {
    setEmbedded(isInIframe())
  }, [])

  return (
    <SettingsStateContext.Provider value={{ ...value, isEmbedded: embedded }}>
      {children}
    </SettingsStateContext.Provider>
  );
}

export function useSettingsState() {
  const data = React.useContext<SettingsContextValue>(SettingsStateContext as Context<SettingsContextValue>);

  if (data === undefined) {
    throw new Error('useSettingsState must be used within a SettingsProvider');
  }

  return {
    ...data.settings,
    isEmbedded: data.isEmbedded,
  };
}

export function useInitialSettings() {
  const data = React.useContext<SettingsContextValue>(SettingsStateContext as Context<SettingsContextValue>);

  if (data === undefined) {
    throw new Error('useInitialSettings must be used within a SettingsProvider');
  }

  return data.initialSettings;
}

function mapLegacySettings(params: InitialSettings): InitialSettings {
  return {
    ...params,
    ...(params.destAddress ? { destination_address: params.destAddress } : {}),
    ...(params.sourceExchangeName ? { fromExchange: params.sourceExchangeName } : {}),
    ...(params.destNetwork ? { to: params.destNetwork } : {}),
    ...(params.lockExchange ? { lockFrom: params.lockExchange } : {}),
    ...(params.lockNetwork ? { lockTo: params.lockNetwork } : {}),
    ...(params.addressSource ? { appName: params.addressSource } : {}),
    ...(params.asset ? { [params.to ? "toAsset" : "fromAsset"]: params.asset } : {}),
    ...(params.lockAsset ? { [params.to ? "lockToAsset" : "lockFromAsset"]: params.lockAsset } : {}),
  }
}

/**
 * Exchange sources and the former CEX / Easy deposit tabs open the swap form
 * with a manual transfer selected. Links may also carry the exchange in `from`,
 * which otherwise names the network it withdraws on.
 */
export function mapManualTransferEntry(params: InitialSettings, settings: Pick<LayerSwapAppSettings, 'sourceExchanges'>): InitialSettings {
  const findExchange = (name?: string) => settings?.sourceExchanges?.find(e => e.name.toLowerCase() === name?.toLowerCase())?.name
  const exchangeInFrom = findExchange(params.from)
  const fromExchange = findExchange(params.fromExchange) ?? exchangeInFrom
  if (!fromExchange && params.defaultTab !== 'cex' && params.defaultTab !== 'deposit') return params

  return {
    ...params,
    fromExchange,
    depositMethod: fromExchange ? 'deposit_address' : params.depositMethod || 'deposit_address',
    ...(exchangeInFrom ? { from: undefined, lockFrom: undefined, hideFrom: undefined } : {}),
  }
}
