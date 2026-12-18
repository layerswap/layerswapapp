# Network pages

Every mainnet network in the Layerswap API has a bridge page at `/transfer/[network]`, and `/networks` lists them all.
There is nothing to add by hand for a new network.

## Pages

- `src/pages/transfer/[network].tsx` is the one template for all networks. The slug is the API name without `_MAINNET`,
  in lower case: `ARBITRUM_MAINNET` is `/transfer/arbitrum`. Sei is `/transfer/sei-bridge`, because `/transfer/sei` is an older guide.
- `/transfer/sei`, `/transfer/dai` and `/transfer/starknet_usdc` are separate, handwritten migration guides.
- `/bridge/starknet` and `/bridge/fuel` redirect to their `/transfer` pages.

## Data

- `src/lib/networkSeo/server.ts` reads the networks, tokens and routes from the API with the app's API client.
- `/networks` is built during the deploy. Network pages are not: each one is made on its first visit, so that
  visitor waits a few seconds.
- After that, a page is refreshed when someone visits it and it is more than a minute old. That visitor still gets
  the old page and the next one gets the new page.
- If a refresh fails, the last good page stays.
- The network list and the lists every page shares are fetched at most once a minute, so a page makes at most 4 API
  requests of its own.
- If a page's route examples fail to load, it shows the last ones it had, or none.
- If the network list fails to load, the sitemap lists only the fixed pages, for one minute.
- A new network gets its page on the first visit, without a deploy. A network whose page address is already taken
  gets no page.
- The widget on the page loads its own networks, tokens and quotes live.

## Text

`src/lib/networkSeo/content.ts` writes the title, description and FAQs for every network. Reviewed text for Starknet and
Fuel is in `src/content/bridgeNetworks.ts`, and for Solana and TON in `content.ts`. When a reviewed FAQ has the same
question as a standard one, the page shows the standard answer.

## Sitemap

`src/pages/sitemap.xml.tsx` lists `/networks`, every network page that has transfers, and the handwritten pages.

## Checking

`scripts/check-seo.mjs` checks the HTML of every page in the sitemap. It still looks for the text of the old Starknet and
Fuel guides, so it fails until it is updated.
