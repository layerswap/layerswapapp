import { create } from 'zustand'
import { persist } from 'zustand/middleware'
interface VersionState {
    version: Version
    setVersion: (v: Version) => void
}

export enum Version {
    Sandbox = 'sandbox',
    Prod = 'prod'
}

export const useVersionStore = create<VersionState>()(persist((set) => ({
    version: Version.Prod,
    setVersion: (v: Version) => set(() => ({ version: v })),
}),
    {
        name: 'version'
    })
)