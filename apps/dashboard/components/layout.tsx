import { ReactNode } from "react"
import Head from "next/head"
import { AuthProvider } from "../context/auth";
import { ThemeProvider } from "./theme-provider";
import { Toaster } from "./ui/toaster";
import { TooltipProvider } from "./ui/tooltip";
import { SiteHeader } from "./site-header";
import { SettingsProvider } from "@/context/settings";
import { LayerswapSettings } from "@/models/LayerswapDashboardSettings";

type Props = {
  children: ReactNode;
  settings?: LayerswapSettings | undefined;
  hideFooter?: boolean;
  hideNavbar?: boolean;
};

const basePath = (process.env.NEXT_PUBLIC_APP_BASE_PATH || "").replace(/\/$/, "")

export default function Layout({ hideNavbar, children, settings }: Props) {

  return (<>
    <Head>
      <title>Layerswap Dashboard</title>
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <link rel="apple-touch-icon" sizes="180x180" href={`${basePath}/favicon/apple-touch-icon.png?v=2`} />
      <link rel="icon" type="image/png" sizes="32x32" href={`${basePath}/favicon/favicon-32x32.png?v=2`} />
      <link rel="icon" type="image/png" sizes="16x16" href={`${basePath}/favicon/favicon-16x16.png?v=2`} />
      <link rel="icon" href={`${basePath}/favicon/favicon.ico?v=2`} />
      <link rel="manifest" href={`${basePath}/favicon/site.webmanifest`} />
      <meta name="msapplication-TileColor" content="#ffffff" />
      <meta name="theme-color" content="#111827" />
      <meta name="description" content="Move crypto across exchanges, blockchains, and wallets." />

      {/* Facebook Meta Tags */}
      <meta property="og:url" content="https://www.layerswap.io/" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content="Layerswap Dashboard" />
      <meta property="og:description" content="Move crypto across exchanges, blockchains, and wallets." />
      <meta property="og:image" content={`/opengraph.jpg?v=2`} />

      {/* Twitter Meta Tags */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta property="twitter:domain" content="layerswap.io" />
      <meta property="twitter:url" content="https://www.layerswap.io/" />
      <meta name="twitter:title" content="Layerswap Dashboard" />
      <meta name="twitter:description" content="Move crypto across exchanges, blockchains, and wallets." />
      <meta name="twitter:image" content={`/opengraphtw.jpg`} />
    </Head>
    <ThemeProvider>
      <TooltipProvider>
        <SettingsProvider data={settings || { organizations: [] }}>
          <AuthProvider>
            {hideNavbar !== true && <SiteHeader />}
            {children}
            <Toaster />
          </AuthProvider>
        </SettingsProvider>
      </TooltipProvider>
    </ThemeProvider>
  </>)
}
