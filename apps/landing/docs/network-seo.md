# Network pages

Every mainnet network in the Layerswap API has a bridge page at `/transfer/[network]`, and `/networks` lists them all.
There is nothing to add by hand for a new network.

## Pages

- `src/pages/transfer/[network].tsx` is the one template for all networks. The slug is the API name without `_MAINNET`,
  in lower case: `ARBITRUM_MAINNET` is `/transfer/arbitrum`.
- Old `/transfer/dai`, `/transfer/usdc` and `/transfer/starknet_usdc` links and variants that name Starknet
  redirect to `/transfer/starknet`.
- `/transfer/usdc-to-[network]` and `/transfer/dai-to-[network]` serve the destination guide.
  For example, `/transfer/usdc-to-solana` serves the Solana guide with `/transfer/solana` as its canonical URL.
- Each route card links to the other network's page. Clicking the rest of the card fills the widget.
- `/bridge/starknet` and `/bridge/fuel` redirect to their `/transfer` pages.

## Data

- `src/lib/networkSeo/server.ts` reads the networks, tokens and routes from the API with the app's API client.
- `/networks` is built during the deploy. Network pages are not: each one is made on its first visit, so that
  visitor waits a few seconds.
- After that, a page is refreshed when someone visits it and it is more than a minute old. That visitor still gets
  the old page and the next one gets the new page.
- If a refresh fails, including the route examples, the last good page stays. If the first visit's build fails, that
  visitor gets an error page and the next visit tries again.
- A page holds the token counts and its first 42 tokens, to stay well under Googlebot's 2 MB HTML limit.
  `/api/network-tokens/[network]` serves the full list, which loads when a visitor asks for more tokens or searches.
- The network list and the lists every page shares are fetched at most once a minute, so a page makes at most 7 API
  requests of its own.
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

`lastmod` is the later of two dates: the one set for that kind of page in `sitemap.xml.tsx`, and the day the network's
newest transferable token was listed (on either network, for route pages). When you change a page's text or markup,
update its date there. Daily fee changes don't count, because Google ignores `lastmod` when it changes without a real
update.

## Structured data

Every page has the `Organization` from `src/content/siteMetadata.ts`, added in `_document.tsx`. Network and route pages
also have a `BreadcrumbList` and an `FAQPage` from `src/lib/networkSeo/structuredData.ts`, built from the same FAQs the
page shows. Google no longer shows FAQ results, so use the [Schema.org validator](https://validator.schema.org/) to
check `FAQPage`.

## IndexNow

Set `INDEXNOW_KEY` on the landing project's Vercel Production environment and redeploy to enable or rotate it.
The build writes only the trimmed key to `public/<key>.txt`. Keep the generated file out of Git.
After deployment, check that `https://layerswap.io/<key>.txt` returns the exact key and look for a new or
updated network URL in [Bing Webmaster Tools](https://www.bing.com/webmasters/indexnow?siteUrl=https://layerswap.io/).

The first successful generation of a network page with transfers submits its canonical URL in the background.
Each running instance keeps a local copy of the last submission in case Vercel Runtime Cache misses a read or
write. Refreshes skip pages whose data matches the last accepted submission.

A 429 pauses IndexNow submissions for every network on `layerswap.io` for at least five minutes, or longer
if requested by `Retry-After`. Vercel Runtime Cache shares this deadline across instances. Each instance also
keeps the deadline locally in case the cache becomes unavailable.

Successful submissions and other 4xx responses start a five-minute cooldown for that page alone. Rejected
changes remain eligible on the first refresh after the cooldown. Timeouts and 5xx errors can retry on the next refresh.
Preview builds and local development skip submissions.

## Checking

Run `node --test scripts/check-indexnow.mjs` from `apps/landing` with Node 24 to test the key file and mock submissions.

`scripts/check-seo.mjs` checks the HTML of every page in the sitemap, including that each network page is under 500 KB,
its structured data matches the page, and every sitemap entry has a `lastmod`. It also checks the Starknet and Fuel
pages, links between network pages, and the old guide redirects. Previews send `x-robots-tag: noindex`, so it can't
pass against one.
