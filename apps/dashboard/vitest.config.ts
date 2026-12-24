import { defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"

export default defineConfig({
    resolve: {
        alias: {
            "@layerswap/telemetry": fileURLToPath(new URL("../../packages/telemetry/src", import.meta.url)),
            "@": fileURLToPath(new URL(".", import.meta.url)),
        },
    },
    esbuild: { jsx: "automatic" },
    test: {
        environment: "jsdom",
        setupFiles: ["./tests/setup.ts"],
        include: ["tests/**/*.test.{ts,tsx}"],
        restoreMocks: true,
    },
})
