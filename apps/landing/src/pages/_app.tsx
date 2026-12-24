import '@/styles/globals.css'
import "@/styles/syntaxHighlight.css";
import type { AppProps } from 'next/app'
import { TelemetryExperience } from '@layerswap/telemetry/react'
import { telemetry } from '@/lib/telemetry'
import { Analytics } from '@vercel/analytics/react'
import MaintananceContent from '@/components/maintanance/maintanance'

export default function App({ Component, pageProps, router }: AppProps) {
  if (process.env.NEXT_PUBLIC_MAINTANANCE == String(true)) return <MaintananceContent />
  return (
    <>
      <Component {...pageProps} />
      <Analytics />
      <TelemetryExperience telemetry={telemetry} route={router.pathname} />
    </>
  )
}
