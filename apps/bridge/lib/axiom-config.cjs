const US_EDGE = 'https://us-east-1.aws.edge.axiom.co'
const EU_EDGE = 'https://eu-central-1.aws.edge.axiom.co'

/** @param {NodeJS.ProcessEnv} env */
function isAxiomIngestionEnabled(env) {
    if (env.AXIOM_INGESTION_ENABLED !== undefined) {
        return env.AXIOM_INGESTION_ENABLED === 'true'
    }
    // Preserve deployments that explicitly opted in with the previous setting.
    return env.NEXT_PUBLIC_TELEMETRY_PROVIDER === 'axiom'
}

/** @param {NodeJS.ProcessEnv} env */
function resolveAxiomIngestionTarget(env) {
    const token = env.AXIOM_TOKEN?.trim()
    const dataset = env.AXIOM_DATASET?.trim()
    const edge = env.AXIOM_EDGE || US_EDGE
    if (!token || !dataset || (edge !== US_EDGE && edge !== EU_EDGE)) return undefined
    return { token, dataset, edge }
}

module.exports = { isAxiomIngestionEnabled, resolveAxiomIngestionTarget }
