import { createAxiomHandler } from '@layerswap/telemetry/server'

export const config = { api: { bodyParser: { sizeLimit: '5mb' } } }

export default createAxiomHandler({ signals: ['exceptions'] })
