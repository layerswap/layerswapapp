import type { PreviewSettings } from '@/lib/getSettings'
import React, { FC } from 'react'

const SettingsStateContext = React.createContext<PreviewSettings | null>(null)

export const SettingsProvider: FC<{ data: PreviewSettings, children?: React.ReactNode }> = ({ children, data }) => {
  return (
    <SettingsStateContext.Provider value={data}>
      {children}
    </SettingsStateContext.Provider>
  );
}

export function useSettingsState() {
  const data = React.useContext(SettingsStateContext)

  if (!data) {
    throw new Error('useSettingsState must be used within a SettingsProvider');
  }

  return data;
}
