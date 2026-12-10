import type { Metadata } from "next";
import "@layerswap/ui-kit/index.css";

export const metadata: Metadata = {
  title: "Layerswap Connect Example",
  description: "Multi-chain wallet connection with <LayerswapConnect>",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0b111f", color: "#e1e3e6", fontFamily: "system-ui, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
