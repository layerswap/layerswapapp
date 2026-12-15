import { APP_QUERY_ATTRIBUTES, createAxiomHandler } from '@layerswap/telemetry/server'

export const config = { api: { bodyParser: { sizeLimit: '5mb' } } }

export default createAxiomHandler({
    queryAttributes: [...APP_QUERY_ATTRIBUTES, 'organization_id', 'app_id', 'method', 'transaction_hash'],
})
