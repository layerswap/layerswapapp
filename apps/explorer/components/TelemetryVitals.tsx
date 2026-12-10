'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { captureMeasurement } from '@/lib/telemetry'

function reportWebVital({ name, value }: { name: string; value: number }) {
    captureMeasurement(name, value, 'web-vital')
}

export default function TelemetryVitals() {
    useReportWebVitals(reportWebVital)
    return null
}
