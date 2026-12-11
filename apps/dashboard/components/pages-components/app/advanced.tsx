import { useState } from "react"
import useSWR from "swr"
import { EmptyPlaceholder } from "@/components/empty-placeholder"
import { DashboardHeader } from "@/components/header"
import { Icons } from "@/components/icons"
import { DashboardShell } from "@/components/shell"
import { Button, ButtonContent } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { useSettingsState } from "@/context/settings"
import { useApiCall } from "@/hooks/useApiCall"
import { usePersistedState } from "@/hooks/usePersistedState"
import { apiClient, type Organization, type SwapProviderPreference } from "@/lib/layerSwapApiClient"
import { ApiResponse } from "@/models/ApiResponse"
import { AdvancedSettings, type ProviderPreference } from "./advanced-settings"
import AppWrapper from "./app-wrapper"

export default function AdvancedPage() {
    const { app, organization } = useSettingsState()

    return (
        <AppWrapper>
            <DashboardShell className="w-full min-w-0">
                <DashboardHeader heading="Advanced" text={`Configure swap routing for ${app?.display_name}.`} />
                <div className="min-w-0 space-y-5 mb-5">
                    {app && organization && <AdvancedContent key={`${organization.id}:${app.id}`} appId={app.id} organization={organization} />}
                </div>
            </DashboardShell>
        </AppWrapper>
    )
}

function AdvancedContent({ appId, organization }: { appId: number; organization: Organization }) {
    const [draft, setDraft] = useState<ProviderPreference | null>(null)
    const [lastSavedPreference, setLastSavedPreference] = usePersistedState<ProviderPreference | null>(
        null, `swap-provider-preference:${organization.id}:${appId}`, "sessionStorage"
    )
    const { data: response, error, isLoading, isValidating, mutate } = useSWR<ApiResponse<SwapProviderPreference>>(`/organizations/${organization.id}/apps/${appId}/swap-provider-preference`, apiClient.fetcher)
    const settings = response?.data

    const { execute: savePreference, loading: isSaving } = useApiCall(
        (value: ProviderPreference) => apiClient.UpdateSwapProviderPreferenceAsync(organization.id, appId, {
            preferred_provider: value.enabled ? value.provider : null,
            price_tolerance_bps: value.enabled ? Number(value.priceToleranceBps) : null,
            extra_wait_ms: value.enabled ? Number(value.extraWaitMs) : null,
        }),
        {
            onSuccess: result => mutate(result, false).then(() => setDraft(null)),
        }
    )

    if (isLoading) return null
    if (error || response?.error || !settings || !settings.is_configured || !settings.available_providers.length) {
        return (
            <EmptyPlaceholder role="status">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
                    <Icons.warning className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
                </div>
                <EmptyPlaceholder.Title>Provider settings unavailable</EmptyPlaceholder.Title>
                <EmptyPlaceholder.Description>
                    {error || response?.error || !settings
                        ? "We couldn’t load your provider settings. Please try again."
                        : !settings.is_configured
                            ? "Provider limits haven’t been configured yet."
                            : "No swap providers are available yet."}
                </EmptyPlaceholder.Description>
                <Button type="button" variant="outline" disabled={isValidating} aria-busy={isValidating} onClick={() => { void mutate() }}>
                    <ButtonContent loading={isValidating}>Try again</ButtonContent>
                </Button>
            </EmptyPlaceholder>
        )
    }

    const bpsRange = settings.price_tolerance_bps_range
    const waitRange = settings.extra_wait_ms_range
    const savedPreference: ProviderPreference = {
        enabled: Boolean(settings.preferred_provider),
        provider: settings.preferred_provider ?? settings.available_providers[0],
        priceToleranceBps: String(settings.price_tolerance_bps ?? bpsRange.default),
        extraWaitMs: String(settings.extra_wait_ms ?? waitRange.default),
    }
    const preference = draft ?? savedPreference
    const limits = { minBps: bpsRange.minimum!, maxBps: bpsRange.maximum!, minExtraWaitMs: waitRange.minimum!, maxExtraWaitMs: waitRange.maximum! }

    async function saveChanges() {
        const result = await savePreference(preference)
        if (result) toast({ title: "Settings saved" })
    }

    function changeEnabled(enabled: boolean) {
        if (!enabled) setLastSavedPreference(savedPreference)
        void savePreference({ ...(enabled ? lastSavedPreference ?? savedPreference : savedPreference), enabled })
    }

    return <AdvancedSettings value={preference} savedValue={savedPreference} providers={settings.available_providers} limits={limits} onChange={setDraft} onEnabledChange={changeEnabled} onSave={() => { void saveChanges() }} isSaving={isSaving} />
}
