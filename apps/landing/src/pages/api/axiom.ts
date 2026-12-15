import { APP_QUERY_ATTRIBUTES, createAxiomHandler } from '@layerswap/telemetry/server'

export const config = { api: { bodyParser: { sizeLimit: '5mb' } } }

export default createAxiomHandler({
    queryAttributes: [
        ...APP_QUERY_ATTRIBUTES, 'kind', 'flow_id', 'error_code', 'source_network', 'destination_network',
        'source_token', 'destination_token', 'deposit_method',
    ],
})
