import React, { FC, useCallback, useContext, useMemo, useState } from 'react'
import { LayerswapDashboardSettings, LayerswapSettings } from '../models/LayerswapDashboardSettings'
import { useRouter } from 'next/router';

interface SettingsContextValue extends LayerswapDashboardSettings {
  setTelegramGroupInviteHash: (organizationId: number, inviteHash: string) => void
}

const SettingsStateContext = React.createContext<SettingsContextValue | null>(null);

export const SettingsProvider: FC<{ data: LayerswapSettings, children?: React.ReactNode }> = ({ children, data }) => {
  const router = useRouter()
  const [telegramInviteHashes, setTelegramInviteHashes] = useState<Partial<Record<number, string>>>({})

  const setTelegramGroupInviteHash = useCallback((organizationId: number, inviteHash: string) => {
    setTelegramInviteHashes(previous => ({ ...previous, [organizationId]: inviteHash }))
  }, [])

  // Keep confirmed, write-once invites available while server props catch up.
  // Key by organization ID so switching organizations cannot reuse another chat.
  const organizations = useMemo(() => data.organizations.map(org => {
    const inviteHash = telegramInviteHashes[org.id]
    if (org.telegram_group_invite_hash || !inviteHash) return org
    return { ...org, telegram_group_invite_hash: inviteHash }
  }), [data.organizations, telegramInviteHashes])

  const organization = organizations.find(o => o.name === router.query.organization?.toString().split('/')[0])
  const app = organization?.apps && organization?.apps.find(a => a.display_name === router.query.app || a.display_name === router.query.organization?.toString().split('/')[1]) || undefined

  const settings: SettingsContextValue = {
    organization,
    app,
    organizations,
    setTelegramGroupInviteHash
  }

  return (
    <SettingsStateContext.Provider value={settings}>
      {children}
    </SettingsStateContext.Provider>
  );
}

export function useSettingsState(): SettingsContextValue {
  const data = useContext(SettingsStateContext);

  if (data === null) {
    throw new Error('useSettingsState must be used within a SettingsProvider');
  }

  return data;
}
