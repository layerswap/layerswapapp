import { LayerswapAppSettings } from '@/models/LayerswapAppSettings';
import React, { Context, FC } from 'react'

export const SettingsStateContext = React.createContext<LayerswapAppSettings | null>(null);

export const SettingsProvider: FC<{ data: LayerswapAppSettings, children?: React.ReactNode }> = ({ children, data }) => {
  return (
    <SettingsStateContext.Provider value={data}>
      {children}
    </SettingsStateContext.Provider>
  );
}

export function useSettingsState() {
  const data = React.useContext<LayerswapAppSettings>(SettingsStateContext as Context<LayerswapAppSettings>);

  if (data === undefined) {
    throw new Error('useSettingsState must be used within a SettingsProvider');
  }

  return data;
}
