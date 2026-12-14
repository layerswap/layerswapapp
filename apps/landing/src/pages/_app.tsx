import '@/styles/globals.css'
import "@/styles/syntaxHighlight.css";
import type { AppProps } from 'next/app'
import { Analytics } from '@vercel/analytics/react'
import MaintananceContent from '@/components/maintanance/maintanance'

export default function App({ Component, pageProps }: AppProps) {
  if (process.env.NEXT_PUBLIC_MAINTANANCE == String(true)) return <MaintananceContent />
  return (
    <>
      <Component {...pageProps} />
      <Analytics />
    </>
  )
}
