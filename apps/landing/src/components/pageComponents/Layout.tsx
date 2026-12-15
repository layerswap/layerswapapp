import { FC } from "react"
import Head from 'next/head'
import { LayerswapSettings } from "@/models/LayerswapSettings";
import { LayerswapAppSettings } from "@/models/LayerswapAppSettings";
import { SettingsProvider } from "@/context/settings";
import AppWrapper from "./AppWrapper";

type Props = {
    children?: React.ReactNode
    hideFooter?: boolean
    settings?: LayerswapSettings;
};

const Layout: FC<Props> = ({ children, settings, hideFooter }) => {
    let appSettings = new LayerswapAppSettings(settings)

    return (
        <>
            <Head>
                <title>Layerswap I Fast, Affordable, Secure Asset Bridging & Swapping</title>
                <link rel="icon" type="image/png" href="/favicon/favicon-96x96.png" sizes="96x96" />
                <link rel="icon" type="image/svg+xml" href="/favicon/favicon.svg" />
                <link rel="shortcut icon" href="/favicon/favicon.ico" />
                <link rel="apple-touch-icon" sizes="180x180" href="/favicon/apple-touch-icon.png" />
                <link rel="manifest" href="/favicon/site.webmanifest" />
                <meta name="apple-mobile-web-app-title" content="Layerswap" />
                <link rel="canonical" href="https://layerswap.io/" />
                <meta name="msapplication-TileColor" content="#ffffff" />
                <meta name="theme-color" content="#111827" />
                <meta name="description" content="Layerswap Labs is an industry-leading blockchain company building innovative solutions for cross-chain asset transfers." />

                {/* Facebook Meta Tags */}
                <meta property="og:url" content="https://layerswap.io/" />
                <meta property="og:type" content="website" />
                <meta property="og:title" content="Layerswap I Fast, Affordable, Secure Asset Bridging & Swapping" />
                <meta property="og:description" content="Layerswap Labs is an industry-leading blockchain company building innovative solutions for cross-chain asset transfers." />
                <meta property="og:image" content="https://layerswap.io/opengraph.jpg?v=2" />

                {/* Twitter Meta Tags */}
                <meta name="twitter:card" content="summary_large_image" />
                <meta property="twitter:domain" content="layerswap.io" />
                <meta property="twitter:url" content="https://layerswap.io/" />
                <meta name="twitter:title" content="Layerswap I Fast, Affordable, Secure Asset Bridging & Swapping" />
                <meta name="twitter:description" content="Layerswap Labs is an industry-leading blockchain company building innovative solutions for cross-chain asset transfers." />
                <meta name="twitter:image" content="https://layerswap.io/opengraphtw.jpg" />
            </Head>
            <SettingsProvider data={appSettings}>
                <AppWrapper hideFooter={hideFooter}>
                    {children}
                </AppWrapper>
            </SettingsProvider>
        </>
    )
}

export default Layout
