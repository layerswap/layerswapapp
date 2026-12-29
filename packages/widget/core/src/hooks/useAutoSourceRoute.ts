import { useEffect, useMemo, useState } from 'react'
import { useFormikContext } from 'formik'
import useDepositAddressSources from './useDepositAddressSources'
import useExchangeNetworks from './useExchangeNetworks'
import { filterRoutesByQuery } from './useFormRoutes'
import { useInitialSettings, useSettingsState } from '@/context/settings'
import { SwapFormValues } from '@/components/Pages/Swap/Form/SwapFormValues'
import { findEntryExchange, pickAutoSource, resolveManualSources } from '@/helpers/manualSources'

type Options = {
    /** Swap page only: honor the integrator's locks and keep the sent token when the network has to change. */
    isSwapPage?: boolean
}

/**
 * Owns which sources a manual transfer can use and keeps `from`/`fromAsset`
 * inside that list, switching to another one when the selection drops out of it.
 */
export default function useAutoSourceRoute({ isSwapPage }: Options = {}) {
    const { values, setFieldValue } = useFormikContext<SwapFormValues>()
    const { to, toAsset, from, fromAsset, fromExchange } = values
    const initialSettings = useInitialSettings()
    const { sourceExchanges } = useSettingsState()

    const { data, isLoading: sourcesLoading } = useDepositAddressSources({
        destinationNetwork: to?.name,
        destinationToken: toAsset?.symbol,
    })
    const { networks, isLoading: exchangeLoading, error: exchangeError } = useExchangeNetworks({
        fromExchange: fromExchange?.name,
        to: to?.name,
        toAsset: toAsset?.symbol,
    })
    const isLoading = !!(to?.name && toAsset?.symbol) && (sourcesLoading || (!!fromExchange && exchangeLoading))

    // `from` can name an exchange, in which case the lock is on the exchange and not on a network.
    const locksNetwork = !!isSwapPage && !!initialSettings.lockFrom && !findEntryExchange(sourceExchanges, initialSettings)
    // The address accepts a transfer from anywhere, so a failed exchange lookup must not block it.
    const exchangeNetworks = fromExchange && !exchangeError ? networks : undefined

    const sourceRoutes = useMemo(() => {
        if (!data?.data || (exchangeNetworks === undefined && !!fromExchange && !exchangeError)) return undefined
        const routes = resolveManualSources(data.data, exchangeNetworks)
        return locksNetwork ? filterRoutesByQuery(routes, 'from', initialSettings) : routes
    }, [data?.data, exchangeNetworks, fromExchange, exchangeError, locksNetwork, initialSettings])

    const isSourceInRoutes = useMemo(() => {
        if (!sourceRoutes || !from || !fromAsset) return false
        return sourceRoutes.some(r => r.name === from.name && r.tokens.some(t => t.symbol === fromAsset.symbol))
    }, [sourceRoutes, from?.name, fromAsset?.symbol])

    // An exchange or a lock can leave no source at all. Clearing the selection then
    // reports "No source route available" instead of creating a swap outside the filter.
    const hasNoAllowedSource = (!!fromExchange || locksNetwork) && sourceRoutes?.length === 0

    // True only when we have positive evidence that this hook is about to change
    // `from`/`fromAsset`. Callers (e.g. the auto-submit) gate on this so we don't
    // briefly fire a doomed swap creation.
    //
    // Deliberately false when an unfiltered sources fetch failed or returned no
    // sources: those cases warrant a real server response (and error toast) rather
    // than silent blocking, since this hook will not be picking a new source.
    const isAutoSourceUpdating = isLoading
        || (!!sourceRoutes?.length && !isSourceInRoutes)
        || (hasNoAllowedSource && !!from)

    const [replaced, setReplaced] = useState<{ selection: string, network: string, token: string }>()
    const selectionKey = (network?: string, token?: string) => [fromExchange?.name, network, token, to?.name, toAsset?.symbol].join('|')

    useEffect(() => {
        if (isLoading || !sourceRoutes || isSourceInRoutes) return

        if (hasNoAllowedSource && from) {
            setFieldValue('from', undefined, true)
            setFieldValue('fromAsset', undefined, true)
            return
        }

        const pick = pickAutoSource(sourceRoutes, isSwapPage ? fromAsset?.symbol : undefined)
        if (pick) {
            setReplaced(from && fromAsset ? { selection: selectionKey(pick.network.name, pick.token.symbol), network: from.display_name, token: fromAsset.asset } : undefined)
            setFieldValue('from', pick.network, true)
            setFieldValue('fromAsset', pick.token, true)
        }
    }, [sourceRoutes, isSourceInRoutes, isLoading, hasNoAllowedSource, from?.name])

    return {
        sourceRoutes: sourceRoutes ?? [],
        isAutoSourceUpdating,
        hasNoAllowedSource,
        /** The selection this hook replaced, while its replacement is still selected. */
        replacedSource: replaced?.selection === selectionKey(from?.name, fromAsset?.symbol) ? replaced : undefined,
    }
}
