const { withTelemetry } = require('@layerswap/telemetry/config')
const { PHASE_PRODUCTION_BUILD } = require('next/constants')
const { writeIndexNowKey } = require('./scripts/indexnow-key')
const path = require('node:path')
const workspaceRoot = path.resolve(__dirname, '../..')

const partnerQueryParams = [
  "from",
  "to",
  "lockAddress",
  "lockFrom",
  "lockTo",
  "lockAsset",
  "destAddress",
  "addressSource",
  "addressSource",
  "hideRefuel",
  "hideAddress",
  "hideFrom",
  "hideTo",
  "asset",
  "amount",
  "externalId",
  "signature",
  "timestamp",
  "apiKey",
  "balances",
  "account",
  "actionButtonText",
  "sourceExchangeName",
  "destNetwork",
  "lockNetwork",
  "lockExchange"
]
const DOCS_URL = 'https://docs.layerswap.io'
const blog_redirects = [
  {
    source: '/userguide',
    destination: `${DOCS_URL}/home`,
    permanent: true
  },
  {
    source: '/blog/guide/Privacy_Policy',
    destination: `${DOCS_URL}/legal/privacy-policy`,
    permanent: true,
  },
  {
    source: '/blog/guide/Terms_of_Service',
    destination: `${DOCS_URL}/legal/terms-of-service`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_Binance_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_Bitfinex_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_BITTREX_GLOBAL_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_Coinbase_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_cryptocom_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_Huobi_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_Kraken_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_KuCoin_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
  {
    source: '/blog/guide/How_to_transfer_crypto_from_Okex_to_L2',
    destination: `${DOCS_URL}/home`,
    permanent: true,
  },
]

const partnerRedirects = partnerQueryParams.map(param => {
  return {
    source: '/',
    destination: '/app',
    permanent: true,
    has: [
      {
        type: 'query',
        key: param
      }
    ]
  }
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  productionBrowserSourceMaps: true,
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  images: {
    domains: ["stagelslayerswapbridgesa.blob.core.windows.net", "bransferstorage.blob.core.windows.net", "devlslayerswapbridgesa.blob.core.windows.net", "prodlslayerswapbridgesa.blob.core.windows.net", "cdn.layerswap.io", "layerswap.io"],
    minimumCacheTTL: 3600
  },
  transpilePackages: [
    '@layerswap/telemetry',
    "@radix-ui/react-dismissable-layer",
    '@layerswap/wallet-imtbl-passport',
  ],
  rewrites: async () => [
    {
      source: '/transfer/:slug((?!(?:usdc|dai)-to-|.+-to-(?:usdc|dai)$).+-to-.+)',
      destination: '/transfer/:slug',
    },
    {
      source: '/transfer/:slug((?:.*-)?ton(?:-.*)?)',
      destination: '/transfer/ton',
    },
    {
      source: '/transfer/:slug((?:.*-)?solana(?:-.*)?)',
      destination: '/transfer/solana',
    },
    {
      source: '/transfer/:slug((?:.*-)?sei(?:-.*)?)',
      destination: '/transfer/sei',
    },
    {
      source: '/transfer/:asset(usdc|dai)-to-:network',
      destination: '/transfer/:network',
    },
  ],
  redirects: async () => [
    ...partnerRedirects,
    ...blog_redirects,
    {
      source: '/transfer/:slug((?:usdc|dai)-to-starknet|starknet-to-(?:usdc|dai))',
      destination: '/transfer/starknet',
      permanent: true
    },
    {
      // Redirects run before rewrites. Keep the bare token aliases, but only
      // redirect longer slugs that name Starknet so usdc-to-solana reaches Solana.
      source: '/transfer/:slug(dai|usdc|starknet_usdc|(?!starknet$|.+-to-)(?:[^/]+-)?starknet(?:-[^/]+)?)',
      destination: '/transfer/starknet',
      permanent: true
    },
    {
      source: '/bridge/starknet',
      destination: '/transfer/starknet',
      permanent: true
    },
    {
      source: '/bridge/fuel',
      destination: '/transfer/fuel',
      permanent: true
    },
    {
      source: '/swap/:swapId*',
      destination: '/app/swap/:swapId*',
      permanent: true
    },
    {
      source: '/transactions',
      destination: '/app/transactions',
      permanent: true
    },
    {
      source: '/campaigns',
      destination: '/app/campaigns',
      permanent: true
    },
    {
      source: '/campaigns/:campaign*',
      destination: '/app/campaigns/:campaign*',
      permanent: true
    },
    {
      source: '/rewards',
      destination: '/app/campaigns',
      permanent: true
    },
    {
      source: '/auth',
      destination: '/app/auth',
      permanent: true
    },
    {
      source: '/exchanges',
      destination: '/app/exchanges',
      permanent: true
    },
    {
      source: '/integration',
      destination: 'https://playground.layerswap.io/',
      permanent: true
    },
    {
      source: '/forpartners',
      destination: 'https://layerswap.io/dashboard/chat',
      permanent: true
    },
    {
      source: '/app/forpartners',
      destination: 'https://layerswap.io/dashboard/chat',
      permanent: true
    },
    {
      source: '/salon',
      destination: '/app/salon',
      permanent: true
    },
    {
      source: '/migration/:slug',
      destination: '/transfer/:slug',
      permanent: true
    },
  ]
}

module.exports = phase => {
  if (phase === PHASE_PRODUCTION_BUILD) {
    writeIndexNowKey(__dirname)
  }
  return withTelemetry(nextConfig, phase, process.env)
}
