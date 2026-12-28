# Network pages

Every mainnet network in the Layerswap API has a bridge page at `/transfer/[network]`, and `/networks` lists them all.
There is nothing to add by hand for a new network.

## Pages

- `src/pages/transfer/[network].tsx` is the one template for all networks. The slug is the API name without `_MAINNET`,
  in lower case: `ARBITRUM_MAINNET` is `/transfer/arbitrum`.
- Old `/transfer/dai` and `/transfer/starknet_usdc` links, and their slug variants, redirect to `/transfer/starknet`.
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
- The network list and the lists every page shares are fetched at most once a minute, so a page makes at most 4 API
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

## IndexNow

The landing project's Vercel Production environment needs `INDEXNOW_KEY` and a private Vercel Blob store.
Connect the store to Production with OIDC and the `INDEXNOW` prefix so that Vercel sets `INDEXNOW_STORE_ID`.
To set up a new store once, run these commands with the Vercel CLI:

```sh
vercel storage create layerswap-indexnow --type blob --access private --region iad1 --scope layerswap
vercel storage connect layerswap-indexnow --project layerswap-landing --environment production --auth oidc --prefix INDEXNOW --scope layerswap
```

Redeploy after configuring the store or rotating the key.
The build writes only the trimmed key to `public/<key>.txt`. Keep the generated file out of Git.
After deployment, check that `https://layerswap.io/<key>.txt` returns the exact key and look for a new or
updated network URL in [Bing Webmaster Tools](https://www.bing.com/webmasters/indexnow?siteUrl=https://layerswap.io/).

The first successful generation of a network page with transfers submits its canonical URL in the background.
Each running instance keeps a local copy of the last submission in case Vercel Runtime Cache misses a read or
write. Refreshes skip pages whose data matches the last accepted submission.

A 429 pauses submissions for every network on `layerswap.io` for at least five minutes, or longer if requested
by `Retry-After`. The private blob `indexnow/layerswap.io.txt` holds only the deadline in milliseconds since the
Unix epoch. Each eligible submission checks it directly at the origin. The first 429 creates the blob. Further
updates require a matching ETag, so competing writers reread the deadline and can only extend it.
Each instance remembers the longest pause it has seen. If the store is unconfigured or a read fails, the
page still renders and the notifier skips that attempt.

Successful submissions and other 4xx responses start a five-minute cooldown for that page alone. Rejected
changes remain eligible on the first refresh after the cooldown. Timeouts and 5xx errors can retry on the next refresh.
Preview builds and local development skip submissions.

## Checking

Run `node --test scripts/check-indexnow.mjs` from `apps/landing` with Node 24 to test the key file and mock submissions.

`scripts/check-seo.mjs` checks the HTML of every page in the sitemap, including that each network page is under 500 KB. It
also checks the Starknet and Fuel pages, links between network pages, and the old guide redirects. Previews send
`x-robots-tag: noindex`, so it can't pass against one.
