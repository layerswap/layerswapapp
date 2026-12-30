import { useTranslation } from "@layerswap/ui-kit/localization"
import { THEME_COLORS, ThemeData } from "@layerswap/widget";
import { useRouter } from 'next/router';
import Head from "next/head";
import AppWrapper from "./AppWrapper";
import type { JSX } from 'react';

const META_DESCRIPTION = "Layerswap is the most affordable way to swap & bridge crypto assets across Solana, Ethereum, Bitcoin, Starknet, TON, Fuel, and other blockchains.";

type Props = {
  children: JSX.Element | JSX.Element[];
  themeData?: ThemeData | null
};

export default function Layout({ children, themeData }: Props) {
  const t = useTranslation();
  const router = useRouter();

  themeData = themeData || THEME_COLORS.default

  const basePath = router?.basePath ?? ""
  const isCanonical = (router.pathname === "/app" || router.pathname === "/") && Object.keys(router.query).length === 0;

  return (<>
    <Head>
      <title>{t("Layerswap App I Bridge & Swap Tokens Across Chains")}</title>
      <link rel="icon" type="image/png" href={`${basePath}/favicon/favicon-96x96.png`} sizes="96x96" />
      <link rel="icon" type="image/svg+xml" href={`${basePath}/favicon/favicon.svg`} />
      <link rel="shortcut icon" href={`${basePath}/favicon/favicon.ico`} />
      <link rel="apple-touch-icon" sizes="180x180" href={`${basePath}/favicon/apple-touch-icon.png`} />
      <link rel="manifest" href={`${basePath}/favicon/site.webmanifest`} />
      <meta name="apple-mobile-web-app-title" content="Layerswap" />
      <meta name="msapplication-TileColor" content="#ffffff" />
      <meta name="theme-color" content={`rgb(${themeData?.secondary?.[900] || THEME_COLORS.default.secondary?.[900]})`} />
      <meta name="description" content={t(META_DESCRIPTION)} />
      {isCanonical && <link rel="canonical" href="https://layerswap.io/app/" />}

      {/* Facebook Meta Tags */}
      <meta property="og:url" content={`https://www.layerswap.io/${basePath}`} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={t("Layerswap App I Bridge & Swap Tokens Across Chains")} />
      <meta property="og:description" content={t(META_DESCRIPTION)} />
      <meta property="og:image" content={`https://layerswap.io/${basePath}/opengraph.jpg?v=2`} />

      {/* Twitter Meta Tags */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta property="twitter:domain" content="layerswap.io" />
      <meta property="twitter:url" content={`https://www.layerswap.io/${basePath}`} />
      <meta name="twitter:title" content={t("Layerswap App I Bridge & Swap Tokens Across Chains")} />
      <meta name="twitter:description" content={t(META_DESCRIPTION)} />
      <meta name="twitter:image" content={`https://layerswap.io/${basePath}/opengraphtw.jpg`} />

      <meta name="color-scheme" content="light dark"></meta>
    </Head>
    <AppWrapper>
      {children}
    </AppWrapper>
  </>)
}
