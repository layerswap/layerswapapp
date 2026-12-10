type Attributes = Record<string, string>
type Session = { id: string; attributes: Attributes }
type SessionAPI = { getSession: () => Session; setSession: (session: Session) => void }

export function createSwapContextWriter(api: SessionAPI) {
    return (attributes: Attributes, replace = false): boolean => {
        const currentSwap = api.getSession().attributes.swap_id
        const differentSwap = !!(attributes.swap_id && currentSwap && attributes.swap_id !== currentSwap)
        return updateSessionContext(api, 'swap', attributes, replace || differentSwap)
    }
}

const WALLET_CONTEXT_KEYS = new Set([
    'connected_wallets', 'connected_wallet_count', 'connected_wallets_omitted', 'connected_wallets_state',
])

const SWAP_CONTEXT_KEYS = new Set([
    'schema_version', 'step', 'stage', 'outcome', 'path', 'swap_id', 'previous_swap_id',
    'reason_code', 'reason', 'action', 'provider', 'transaction_hash', 'input_transaction_hash',
    'output_transaction_hash', 'refund_transaction_hash', 'status', 'phase', 'deposit_method',
    'requested_amount', 'from_address', 'to_address', 'source_network', 'destination_network',
    'source_token', 'destination_token', 'confirmations', 'max_confirmations', 'journey_id',
    'sequence', 'attempt', 'previous_step', 'previous_outcome', 'previous_step_duration_ms',
    'journey_duration_ms', 'page_url', 'stalled_step', 'stall_threshold_ms',
])

export function updateSessionContext(
    api: SessionAPI,
    owner: 'swap' | 'wallet',
    incoming: Attributes,
    replace = true,
): boolean {
    const current = api.getSession()
    if (!current?.id) return false
    const owned = owner === 'wallet' ? WALLET_CONTEXT_KEYS : SWAP_CONTEXT_KEYS
    const attributes: Attributes = { ...current.attributes }
    if (replace) for (const key of owned) delete attributes[key]
    for (const [key, value] of Object.entries(incoming)) {
        // Explicit ownership prevents collisions and accidental provider dumps.
        if (owned.has(key)) attributes[key] = value
    }
    const previous = current.attributes ?? {}
    if (Object.keys(previous).length === Object.keys(attributes).length
        && Object.entries(attributes).every(([key, value]) => previous[key] === value)) return true
    api.setSession({ ...current, attributes })
    return true
}

/** A registry subscription shared by the React observer and its deterministic tests. */
export function observeWalletContext<T>(
    registry: { getEntries(): readonly { store: { getState(): T } }[]; subscribe(listener: () => void): () => void },
    publish: (snapshots: T[]) => void,
    clear: () => void,
): () => void {
    const update = () => {
        try { publish(registry.getEntries().map(entry => entry.store.getState())) }
        catch { /* Telemetry must not interrupt provider store notifications. */ }
    }
    const unsubscribe = registry.subscribe(update)
    update()
    return () => {
        unsubscribe()
        try { clear() } catch { /* No wallet details in fallback console logs. */ }
    }
}
