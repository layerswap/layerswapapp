import { useMemo } from "react"
import type { ThemeData } from "@layerswap/widget-types"
import { themeCssVariables } from "./themeVariables"

/** The theme's `--ls-*` variables on `:root`. */
export function ThemeStyle({ theme }: { theme?: ThemeData | null }) {
    const css = useMemo(() => `:root {${themeCssVariables(theme)}}`, [theme])
    return <style>{css}</style>
}
