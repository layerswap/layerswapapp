import { APP_QUERY_ATTRIBUTES, createAxiomHandler } from '@layerswap/telemetry/server'

// The browser client sends at most 48 KB of records per batch.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } }

export default createAxiomHandler({
    maxOutputBytes: 1024 * 1024,
    queryAttributes: [
        ...APP_QUERY_ATTRIBUTES, 'kind', 'flow_id', 'error_code', 'source_network', 'destination_network',
        'source_token', 'destination_token', 'deposit_method',
    ],
})
