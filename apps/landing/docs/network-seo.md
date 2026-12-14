# Network search visibility

## Findings (September 16, 2026)

- The public `https://layerswap.io/sitemap.xml` returned HTTP 404. The live robots file advertised `https://www.layerswap.io/sitemap.xml`.
- The homepage canonical uses `https://layerswap.io/`. Its initial HTML contained no links to Starknet or Fuel landing pages; guide navigation sits inside a closed dropdown.
- There was no Fuel landing page. The generic `/transfer/starknet` URL was rewritten to the USDC.e migration page, whose title, content, and canonical target that narrower task.
- Existing transfer pages used their own canonicals but the homepage URL in social metadata.
- Public search surfaced Layerswap mentions on the networks’ official websites. This does not establish Google ranking positions or an indexing diagnosis. Search Console access is needed to distinguish discovery, indexing, canonical selection, and ranking issues.

## Implementation

- `/transfer/starknet` and `/transfer/fuel` follow `src/pages/transfer/solana.tsx` directly: `TransferLayout`, `FixedSidebar.Header`, `FixedSidebar.Content`, and `WidgetWrapper`, followed by a network-specific transfer content component.
- Content lives under `TransferPage/transfers/starknet` and `TransferPage/transfers/fuel`, using the existing `Widget.Header`, `Widget.Content`, `TransferHeader`, `Benefits`, `HowItWorks`, and `TransferFAQ` components. The existing layout, styling, and widget dimensions are preserved.
- All seven transfer guides now render their headings on the server. CSS controls which existing responsive heading is visible, replacing viewport checks that ran only after JavaScript loaded. This also fixes the missing heading between 640px and 767px. The guide heading and content no longer begin transparent while waiting for an entrance animation.
- FAQ answers stay mounted in server HTML. Closed answers remain hidden with CSS, including their links and accessibility-tree content; the existing Radix accordion still handles opening, closing, and keyboard navigation. Removing a leading space fixes the StarkGate link in the DAI FAQ that server rendering exposed.
- TON and DAI benefit descriptions use inline spans inside the existing paragraph wrapper, fixing invalid nested paragraphs and their hydration errors without changing the design.
- There is no separate bridge directory or new layout component. The User Guides menu links directly to the transfer pages.
- Each guide has network-specific metadata, a self-referencing canonical, and its mainnet destination preselected in the existing widget. Existing USDC and DAI migration guides remain separate.
- Homepage and help social URLs now match their canonicals too; help social-image URLs no longer contain duplicate slashes.
- `/sitemap.xml` includes the homepage, help, and all seven transfer guides. robots.txt points to the non-www canonical host. `/bridge/starknet` and `/bridge/fuel` redirect to the transfer pages for compatibility with earlier preview links.
- The shared widget initializes Immutable Passport only when its required credentials are configured. Its dimensions and rendering match the original transfer widget.

## Validation

From the workspace root, run `pnpm --filter @layerswap/landing... build`, then
`pnpm --filter @layerswap/landing start`. In a second terminal:

```sh
pnpm --filter @layerswap/landing exec node scripts/check-seo.mjs
# Or check a deployed environment:
SEO_BASE_URL=https://layerswap.io pnpm --filter @layerswap/landing exec node scripts/check-seo.mjs
```

The smoke check requests raw HTML and verifies status codes, all nine expected sitemap targets, canonicals, unique titles and descriptions, social URLs and image responses, headings and populated FAQ answers on all seven transfer guides, tracking-query canonicals, redirects, and unknown-guide 404s. It requires the homepage’s existing settings API to be reachable. Browser checks cover visibility with JavaScript disabled, responsive headings, the existing fixed-sidebar layout, selected network, and accordion keyboard behavior. The transfer widget and FAQ interactions still require JavaScript; guide headings, copy, and answer text do not require JavaScript to be present in the HTML.

Validated: production build and raw-HTML smoke checks for all nine sitemap targets. All seven guides were checked with JavaScript disabled at 390, 639, 640, 700, 768, 1024, and 1440px: exactly one responsive guide heading is visible at each width, the main copy is visible, and FAQ answer text is present in the HTML. With JavaScript enabled, all seven guides pass FAQ open/switch/close, keyboard navigation, and closed-panel accessibility checks with no runtime or hydration errors.

Both new pages match the existing Solana guide’s content layout classes, fixed-sidebar classes, and rendered widget width. Network preselection, token selection, and User Guides navigation were checked; screenshots at 1440px and 390px confirm the existing layout. No transfers were submitted. Deployment and Google indexing have not been tested.

The original standalone build reported a lint configuration issue (the monorepo
app now declares `eslint-config-next`): `.eslintrc.json` extends `next/core-web-vitals`, but `eslint-config-next` is absent from package.json and the installed dependencies. The dependency is restored in the workspace app, where lint now runs.

## Release and search follow-up

1. Deploy and run the smoke check against production. Verify the hosting setup forwards `/transfer/*`, the `/bridge/*` redirects, and `/sitemap.xml` to this landing app.
2. Submit `https://layerswap.io/sitemap.xml` in the verified Google Search Console property. Inspect both bridge URLs, run the live URL test, and request indexing. Confirm Google can fetch the page, sees the rendered content, and selects the intended canonical.
3. Check the www/non-www host redirect at the hosting layer and ensure it agrees with the existing non-www canonicals. Check for deployment-level `X-Robots-Tag: noindex` headers.
4. Record a baseline and monitor impressions, clicks, and average positions for “Starknet bridge”, “bridge to Starknet”, “Fuel bridge”, and “bridge to Fuel”, segmented by the new landing URLs. Review indexing first; assess rankings over subsequent weeks.
5. Ask ecosystem partners to point relevant bridge listings at the dedicated page after deployment. Prioritize additional network pages using Search Console demand and product priorities; avoid generating near-identical pages for every network pair.

A sitemap helps discovery but does not guarantee indexing or ranking. Technical fixes create eligible, relevant pages; search performance still depends on content quality, competition, and other ranking signals.

## Sources

- [Google: build and submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google: crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable)
- [Google: consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google: JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google: make lazy-loaded content crawlable](https://developers.google.com/search/docs/crawling-indexing/javascript/lazy-loading)
- [Radix: accordion content and forceMount](https://www.radix-ui.com/primitives/docs/components/accordion)
- [Next.js: static paths](https://nextjs.org/docs/pages/building-your-application/data-fetching/get-static-paths)
- [Starknet bridge directory](https://www.starknet.io/bridges-and-onramps/)
- [Fuel getting-started guide](https://docs.fuel.network/guides/user-quickstart/)
- [Fuel token and gas overview](https://docs.fuel.network/docs/fuel-token-overview/)
- [Fuel bridge](https://app.fuel.network/bridge)

The mainnet identifiers `STARKNET_MAINNET` and `FUEL_MAINNET` were checked against the public Layerswap homepage’s settings payload.
