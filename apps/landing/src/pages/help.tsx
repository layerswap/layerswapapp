import React from 'react';
import Head from "next/head"
import { useRouter } from 'next/router';
import Footer from '@/components/pageComponents/Footer';
import HelpPage from '@/components/pageComponents/HelpPage';
import { IntercomProvider } from 'react-use-intercom';

export default function Help() {
    const router = useRouter()
    const basePath = router?.basePath ?? ""
    const INTERCOM_APP_ID = 'h5zisg78'

    return (
        <>
            <Head>
                <title>Layerswap Help Center</title>
                <link rel="icon" type="image/png" href={`${basePath}/favicon/favicon-96x96.png`} sizes="96x96" />
                <link rel="icon" type="image/svg+xml" href={`${basePath}/favicon/favicon.svg`} />
                <link rel="shortcut icon" href={`${basePath}/favicon/favicon.ico`} />
                <link rel="apple-touch-icon" sizes="180x180" href={`${basePath}/favicon/apple-touch-icon.png`} />
                <link rel="manifest" href={`${basePath}/favicon/site.webmanifest`} />
                <meta name="apple-mobile-web-app-title" content="Layerswap" />
                <link rel="canonical" href="https://layerswap.io/help" />
                <meta name="msapplication-TileColor" content="#ffffff" />
                <meta name="theme-color" content={`rgb(var(--ls-colors-secondary-900))`} />
                <meta name="description" content="Layerswap help resources all in one place—FAQ, transaction history search, and contact details. Contact us directly for personal assistance." />

                {/* Facebook Meta Tags */}
                <meta property="og:url" content="https://layerswap.io/help" />
                <meta property="og:type" content="website" />
                <meta property="og:title" content="Layerswap Help Center" />
                <meta property="og:description" content="Layerswap help resources all in one place—FAQ, transaction history search, and contact details. Contact us directly for personal assistance." />
                <meta property="og:image" content={`https://layerswap.io${basePath}/opengraph.jpg?v=2`} />

                {/* Twitter Meta Tags */}
                <meta name="twitter:card" content="summary_large_image" />
                <meta property="twitter:domain" content="layerswap.io" />
                <meta property="twitter:url" content="https://layerswap.io/help" />
                <meta name="twitter:title" content="Layerswap Help Center" />
                <meta name="twitter:description" content="Layerswap help resources all in one place—FAQ, transaction history search, and contact details. Contact us directly for personal assistance." />
                <meta name="twitter:image" content={`https://layerswap.io${basePath}/opengraphtw.jpg`} />
            </Head>
            <div className='min-h-screen flex flex-col justify-between gap-10'>
                <IntercomProvider appId={INTERCOM_APP_ID} autoBoot>
                    <HelpPage />
                </IntercomProvider>
                <Footer />
            </div>
        </>
    );
}
