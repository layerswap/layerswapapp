'use client'
import { useEffect, useState } from "react";
import { LayerSwapSettings } from "../../Models/LayerSwapSettings";
import { getClientSettings } from "./getClientSettings";

export function useSettings(apiKey: string) {
    const [loading, setLoading] = useState(true)
    const [settings, setSettings] = useState<LayerSwapSettings | null>(null)
    const [error, setError] = useState<Error | null>(null)

    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setSettings(null)
        setError(null);
        (async () => {
            // A throw here would be an unhandled rejection (nothing above an
            // effect catches async errors) and would strand `loading: true`
            // forever — report failure through state instead.
            try {
                const settings = await getClientSettings(apiKey, controller.signal)
                if (!settings) throw new Error('Failed to fetch settings')
                if (!controller.signal.aborted) setSettings(settings)
            } catch (e) {
                if (!controller.signal.aborted) setError(e instanceof Error ? e : new Error(String(e)))
            } finally {
                if (!controller.signal.aborted) setLoading(false)
            }
        })()
        return () => controller.abort()
    }, [apiKey])

    return { settings, loading, error }
}