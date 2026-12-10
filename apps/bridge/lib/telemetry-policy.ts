/** Successful balance reads are a third of all events; failures and partial reads are kept. */
export function shouldCaptureWidgetTelemetry(
    event: { name: string; attributes: Record<string, unknown> },
    nodeEnv = process.env.NODE_ENV,
): boolean {
    if (nodeEnv === 'development') return true
    return !(event.name === 'widget_operation'
        && event.attributes.operation === 'balance_fetch'
        && event.attributes.outcome === 'succeeded')
}
