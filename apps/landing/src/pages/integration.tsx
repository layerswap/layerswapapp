import Integration from "@/components/integration";
import ColorsSchema from "@/components/integration/ColorsSchema";
import LayerSwapApiClient from "@/lib/layerswapApiClient";
import { THEME_COLORS } from "@/models/Theme";
import { InferGetServerSidePropsType } from "next";
import Head from "next/head";
import { useRouter } from "next/router";

export default function IntegrationPage({ settings, themeColors }: InferGetServerSidePropsType<typeof getServerSideProps>) {
    const router = useRouter();
    const basePath = router?.basePath ?? ""

    return (
        <>
            <Head>
                <title>Layerswap</title>
                <link rel="icon" type="image/png" href={`${basePath}/favicon/favicon-96x96.png`} sizes="96x96" />
                <link rel="icon" type="image/svg+xml" href={`${basePath}/favicon/favicon.svg`} />
                <link rel="shortcut icon" href={`${basePath}/favicon/favicon.ico`} />
                <link rel="apple-touch-icon" sizes="180x180" href={`${basePath}/favicon/apple-touch-icon.png`} />
                <link rel="manifest" href={`${basePath}/favicon/site.webmanifest`} />
                <meta name="apple-mobile-web-app-title" content="Layerswap" />
                <link rel="canonical" href="https://layerswap.io/" />
                <meta name="msapplication-TileColor" content="#ffffff" />
                <meta name="theme-color" content="#111827" />
                <meta name="description" content="Move crypto across exchanges, blockchains, and wallets." />

                {/* Facebook Meta Tags */}
                <meta property="og:url" content="https://www.layerswap.io/" />
                <meta property="og:type" content="website" />
                <meta property="og:title" content="Layerswap" />
                <meta property="og:description" content="Move crypto across exchanges, blockchains, and wallets." />
                <meta property="og:image" content={`${basePath}/opengraph.jpg?v=2`} />

                {/* Twitter Meta Tags */}
                <meta name="twitter:card" content="summary_large_image" />
                <meta property="twitter:domain" content="layerswap.io" />
                <meta property="twitter:url" content="https://www.layerswap.io/" />
                <meta name="twitter:title" content="Layerswap" />
                <meta name="twitter:description" content="Move crypto across exchanges, blockchains, and wallets." />
                <meta name="twitter:image" content={`${basePath}/opengraphtw.jpg`} />
            </Head>
            <div className='styled-scroll'>
                <div className="invisible imxMarketplace ea7df14a1597407f9f755f05e25bab42"></div>
                <main className="styled-scroll">
                    <div className="min-h-screen overflow-hidden relative font-robo">
                        {/* <Integration settings={settings} /> */}
                    </div>
                </main>
                <ColorsSchema theme={themeColors} />
            </div>
        </>
    )
}


export async function getServerSideProps(context: any) {

    context.res.setHeader(
        'Cache-Control',
        's-maxage=60, stale-while-revalidate'
    );

    const apiClient = new LayerSwapApiClient()
    const { data: networkData } = await apiClient.GetLSNetworksAsync()
    const { data: exchangeData } = await apiClient.GetSourceExchangesAsync()

    const { data: sourceRoutes } = await apiClient.GetRoutesAsync('sources')
    const { data: destinationRoutes } = await apiClient.GetRoutesAsync('destinations')

    if (!networkData || !exchangeData) return

    const settings = {
        networks: networkData,
        exchanges: exchangeData,
        sourceRoutes: sourceRoutes,
        destinationRoutes: destinationRoutes
    }
    const themeName = context.query.theme as string

    const themeColors = THEME_COLORS[themeName || "gitbook"]

    return {
        props: { settings, themeColors }
    }
}
