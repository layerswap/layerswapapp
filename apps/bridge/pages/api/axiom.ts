import { createAxiomHandler } from '../../../../packages/telemetry/dist/server'

export const config = { api: { bodyParser: { sizeLimit: '5mb' } } }

// Only these bridge fields become queryable columns; full diagnostics stay JSON strings.
const QUERY_ATTRIBUTES = [
    'step', 'stage', 'outcome', 'reason_code', 'error_code', 'occurrence_id',
    'sequence', 'attempt', 'journey_duration_ms', 'previous_step_duration_ms',
    'operation', 'operation_id', 'duration_ms', 'http_status', 'flow_id',
    'source_network', 'destination_network', 'source_token', 'destination_token',
    'deposit_method', 'requested_amount', 'amount_mode', 'provider', 'status',
    'phase', 'action', 'path', 'wallet_balance', 'wallet_balance_network',
    'wallet_balance_token', 'wallet_balance_timestamp',
] as const

export default createAxiomHandler({
    queryAttributes: QUERY_ATTRIBUTES,
    allowTraces: true,
})
