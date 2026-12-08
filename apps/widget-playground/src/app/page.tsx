import { HomeComponent } from '@/components/HomeComponent';
import "@layerswap/widget/index.css"
import { ConfigProvider } from "@/context/ConfigContext";
import "@/styles/globals.css";
import { SettingsProvider } from '@/context/settings';
import { getSettings } from '@layerswap/widget';

type Settings = Awaited<ReturnType<typeof getSettings>>

// In-memory for five minutes: the settings (~9 MB) exceed Next's 2 MB data cache limit. Failures are not cached.
const SETTINGS_TTL_MS = 5 * 60 * 1000
let cachedSettings: { at: number, value: Settings } | undefined

async function getCachedSettings(apiKey: string | undefined): Promise<Settings> {
    if (cachedSettings && Date.now() - cachedSettings.at < SETTINGS_TTL_MS) return cachedSettings.value
    const value = await getSettings(apiKey as string)
    if (value) cachedSettings = { at: Date.now(), value }
    return value
}

export default async function Home() {
    const apiKey = process.env.NEXT_PUBLIC_LAYERSWAP_API_KEY
    const settings = await getCachedSettings(apiKey)
    return (
        <ConfigProvider>
            <SettingsProvider data={settings}>
                <HomeComponent />
            </SettingsProvider>
        </ConfigProvider>
    );
}
