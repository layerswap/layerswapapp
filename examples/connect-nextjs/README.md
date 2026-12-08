# Layerswap Connect example (Next.js)

Multi-chain wallet connection with `<LayerswapConnect>` from `@layerswap/ui-kit`, in its three modes:

- `modal`: a button that opens a dialog (a draggable sheet on mobile)
- `drawer`: a button that opens the drawer Layerswap uses, sliding up inside a container you pass
- `inline`: the connect flow rendered in place

## Run

```bash
yarn install
yarn dev
```

Set your own WalletConnect `projectId` in `src/components/Connect.tsx`.

## Notes

- Import the stylesheet once: `import "@layerswap/ui-kit/index.css"`.
- Pass the chains you support. `fromViemChain` maps viem chains; other chains use `defineChain`.
- Only one `<LayerswapConnect>` can be mounted per page, and it can't share a page with the Layerswap widget yet.
- In drawer mode, the `container` element must be `position: relative` with `overflow: hidden`.
