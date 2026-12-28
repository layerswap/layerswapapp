import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  resolve: {
    alias: [
      { find: "react-router-dom", replacement: "react-router" },
      { find: "stream", replacement: "stream-browserify" },
    ],
  },
  css: {
    postcss: {
      plugins: [],
    },
  },
  define: {
    global: "globalThis",
  },
  ssr: {
    // Published Layerswap ESM uses extensionless imports, including in shared packages.
    noExternal: [/^@layerswap\//, "js-sha3"],
  },
  optimizeDeps: {
    include: ["@layerswap/widget", "@layerswap/wallet-evm", "@layerswap/wallet-svm", "@layerswap/wallet-bitcoin", "@layerswap/wallet-starknet", "js-sha3", "@layerswap/wallets", "@layerswap/wallet-fuel", "@layerswap/wallet-ton", '@layerswap/wallet-paradex', '@layerswap/wallet-imtbl-passport','@layerswap/wallet-tron', '@layerswap/utils'],
  },
});
