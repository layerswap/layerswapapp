import type { ThemeData } from "@layerswap/ui-kit"

// Connect wraps each value in rgb(). Relative colors let the dashboard's
// OKLCH tokens follow the active theme even inside the modal portal.
function channels(token: string) {
    return `from var(--${token}) r g b`
}

export const walletTheme: ThemeData = {
    borderRadius: "extraLarge",
    logo: channels("foreground"),
    buttonTextColor: channels("primary-foreground"),
    tertiary: channels("muted-foreground"),
    primary: {
        DEFAULT: channels("wallet-accent"),
        100: channels("primary-foreground"),
        200: channels("chart-1"),
        300: channels("chart-1"),
        400: channels("chart-2"),
        500: channels("chart-3"),
        600: channels("chart-4"),
        700: channels("primary"),
        800: channels("chart-5"),
        900: channels("chart-5"),
        text: channels("popover-foreground"),
    },
    secondary: {
        DEFAULT: channels("card"),
        100: channels("ring"),
        200: channels("input"),
        // The search input and its parent both use this shade on focus.
        300: "from color-mix(in srgb, var(--foreground) 12%, var(--popover)) r g b",
        400: channels("border"),
        500: channels("muted"),
        600: channels("sidebar"),
        700: channels("popover"),
        800: channels("background"),
        900: channels("background"),
        text: channels("muted-foreground"),
    },
}
