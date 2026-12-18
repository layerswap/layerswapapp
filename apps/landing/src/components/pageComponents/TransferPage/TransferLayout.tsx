import { FC } from "react"
import Header from '@/components/pageComponents/Header'
import Head from 'next/head'
import TransferFooter from './TransferFooter'

type Props = {
    children: React.ReactNode,
    canonicalUrl: string,
    metadata: { title: string, description: string },
    contentClassName?: string,
    footer?: React.ReactNode,
}

const TransferLayout: FC<Props> = ({ children, canonicalUrl, metadata, contentClassName = '', footer = <TransferFooter /> }) => {
    return (
        <>
            <Head>
                <title>{metadata?.title ?? 'Layerswap I Fast, Affordable, Secure Asset Bridging & Swapping'}</title>
                <link rel="icon" type="image/png" href="/favicon/favicon-96x96.png" sizes="96x96" />
                <link rel="icon" type="image/svg+xml" href="/favicon/favicon.svg" />
                <link rel="shortcut icon" href="/favicon/favicon.ico" />
                <link rel="apple-touch-icon" sizes="180x180" href="/favicon/apple-touch-icon.png" />
                <link rel="manifest" href="/favicon/site.webmanifest" />
                <meta name="apple-mobile-web-app-title" content="Layerswap" />
                <link rel="canonical" href={canonicalUrl} />
                <meta name="msapplication-TileColor" content="#ffffff" />
                <meta name="theme-color" content="#111827" />
                <meta name="description" content={metadata?.description ?? "Layerswap Labs is an industry-leading blockchain company building innovative solutions for cross-chain asset transfers."} />

                {/* Facebook Meta Tags */}
                <meta property="og:url" content={canonicalUrl} />
                <meta property="og:type" content="website" />
                <meta property="og:title" content={metadata?.title ?? "Layerswap I Fast, Affordable, Secure Asset Bridging & Swapping"} />
                <meta property="og:description" content={metadata?.description ?? "Layerswap Labs is an industry-leading blockchain company building innovative solutions for cross-chain asset transfers."} />
                <meta property="og:image" content="https://layerswap.io/opengraph.jpg?v=2" />

                {/* Twitter Meta Tags */}
                <meta name="twitter:card" content="summary_large_image" />
                <meta property="twitter:domain" content="layerswap.io" />
                <meta property="twitter:url" content={canonicalUrl} />
                <meta name="twitter:title" content={metadata?.title ?? "Layerswap I Fast, Affordable, Secure Asset Bridging & Swapping"} />
                <meta name="twitter:description" content={metadata?.description ?? "Layerswap Labs is an industry-leading blockchain company building innovative solutions for cross-chain asset transfers."} />
                <meta name="twitter:image" content="https://layerswap.io/opengraphtw.jpg" />
            </Head>
            <div className="flex min-h-screen flex-col text-primary-text antialiased bg-secondary-700 [&>footer]:mt-auto [&>main]:flex-1">

                <Header />
                <div className={`styled-scroll ${contentClassName}`}>
                    {children}
                </div>
                {footer}
            </div>
        </>

    )
}

export default TransferLayout
