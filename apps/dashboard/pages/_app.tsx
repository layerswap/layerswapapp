import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import { Geist, Geist_Mono } from 'next/font/google'
import { SWRConfig } from 'swr/_internal'
import ProgressBar from "@badrap/bar-of-progress"
import Router from "next/router"

const geistSans = Geist({ subsets: ['latin'], variable: '--font-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' })

const progress = new ProgressBar({
  size: 2,
  color: "var(--primary)",
  className: "bar-of-progress",
  delay: 100,
})

Router.events.on("routeChangeStart", progress.start)
Router.events.on("routeChangeComplete", progress.finish)
Router.events.on("routeChangeError", progress.finish)

export default function App({ Component, pageProps }: AppProps) {
  return (
    <SWRConfig value={{ revalidateOnFocus: false }}>
      <style jsx global>{`
        :root {
          --font-sans: ${geistSans.style.fontFamily};
          --font-mono: ${geistMono.style.fontFamily};
        }
      `}</style>
      <div className={`${geistSans.variable} ${geistMono.variable} font-sans`}>
        <Component {...pageProps} />
      </div>
    </SWRConfig>
  )
}
