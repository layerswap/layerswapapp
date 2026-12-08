import { ThemeData, THEME_COLORS as WIDGET_THEME_COLORS } from "@layerswap/widget";

export const THEME_OPTIONS: { value: string, label: string }[] = [
    { value: "default", label: "Default" },
    { value: "light", label: "Light" },
    { value: "neon", label: "Neon" },
    { value: "pastel-pop", label: "Pastel Pop" },
    { value: "ocean-wave", label: "Ocean Wave" },
    { value: "forest-camp", label: "Forest Camp" },
]
export const THEME_COLORS: { [key: string]: ThemeData } = {
    "default": { ...WIDGET_THEME_COLORS.default, borderRadius: 'medium' },
    "light": {
        tertiary: "86, 97, 123",
        buttonTextColor: "17, 17, 17",
        borderRadius: "medium",
        warning: {
            "Foreground": "200, 130, 0",
            "Background": "255, 250, 230"
        },
        error: {
            "Foreground": "220, 50, 50",
            "Background": "255, 240, 240"
        },
        success: {
            "Foreground": "40, 180, 80",
            "Background": "235, 255, 240"
        },
        primary: {
            "DEFAULT": "228, 37, 117",
            "100": "255, 240, 248",
            "200": "252, 210, 230",
            "300": "247, 173, 210",
            "400": "239, 131, 178",
            "500": "228, 37, 117",
            "600": "195, 30, 95",
            "700": "156, 24, 76",
            "800": "117, 18, 57",
            "900": "78, 12, 38",
            "text": "10, 10, 10"
        },
        secondary: {
            "DEFAULT": "240, 243, 248",
            "100": "255, 255, 255",
            "200": "245, 247, 252",
            "300": "235, 238, 245",
            "400": "223, 227, 238",
            "500": "210, 215, 230",
            "600": "190, 196, 214",
            "700": "168, 176, 199",
            "800": "140, 150, 175",
            "900": "110, 121, 150",
            "text": "40, 50, 70"
        }
    },
    "neon": {
      tertiary: "120, 120, 140",
      buttonTextColor: "10, 10, 10",
      logo: "57, 255, 20", // electric green
      borderRadius: "medium",
      warning: {
        Foreground: "255, 225, 0",
        Background: "28, 24, 6",
      },
      error: {
        Foreground: "255, 70, 120",
        Background: "40, 12, 20",
      },
      success: {
        Foreground: "90, 255, 160",
        Background: "10, 35, 25",
      },
      primary: {
        DEFAULT: "255, 0, 170", // hot magenta
        "100": "255, 210, 240",
        "200": "255, 170, 225",
        "300": "255, 130, 210",
        "400": "255, 90, 190",
        "500": "255, 0, 170",
        "600": "210, 0, 150",
        "700": "170, 0, 120",
        "800": "120, 0, 90",
        "900": "80, 0, 60",
        "text": "230, 235, 245",
      },
      secondary: {
        DEFAULT: "10, 10, 18", // near-black blue
        "100": "48, 52, 68",
        "200": "40, 44, 60",
        "300": "33, 36, 52",
        "400": "26, 28, 44",
        "500": "20, 22, 36",
        "600": "16, 18, 30",
        "700": "13, 15, 26",
        "800": "10, 12, 22",
        "900": "7, 9, 18",
        "text": "160, 170, 200",
      },
    },
    "pastel-pop": {
      tertiary: "120, 130, 150",
      buttonTextColor: "20, 20, 20",
      logo: "255, 155, 170",
      borderRadius: "medium",
      warning: {
        Foreground: "200, 130, 60",
        Background: "255, 248, 235",
      },
      error: {
        Foreground: "220, 90, 110",
        Background: "255, 240, 242",
      },
      success: {
        Foreground: "90, 190, 150",
        Background: "238, 252, 245",
      },
      primary: {
        DEFAULT: "255, 105, 180", // pink
        "100": "255, 245, 250",
        "200": "255, 225, 238",
        "300": "255, 200, 225",
        "400": "255, 160, 205",
        "500": "255, 105, 180",
        "600": "230, 90, 160",
        "700": "200, 70, 135",
        "800": "160, 50, 110",
        "900": "120, 35, 85",
        "text": "20, 25, 30",
      },
      secondary: {
        DEFAULT: "235, 245, 255", // airy blue
        "100": "255, 255, 255",
        "200": "245, 250, 255",
        "300": "235, 245, 255",
        "400": "220, 235, 250",
        "500": "205, 225, 245",
        "600": "188, 212, 236",
        "700": "168, 195, 224",
        "800": "145, 175, 210",
        "900": "120, 150, 185",
        "text": "50, 60, 80",
      },
    },
    "ocean-wave": {
      tertiary: "90, 120, 140",
      buttonTextColor: "230, 245, 255",
      logo: "0, 180, 255",
      borderRadius: "medium",
      warning: {
        Foreground: "255, 210, 90",
        Background: "24, 28, 34",
      },
      error: {
        Foreground: "255, 120, 120",
        Background: "32, 20, 22",
      },
      success: {
        Foreground: "120, 230, 170",
        Background: "14, 36, 30",
      },
      primary: {
        DEFAULT: "0, 150, 200", // teal-blue
        "100": "210, 245, 255",
        "200": "180, 235, 250",
        "300": "140, 220, 245",
        "400": "90, 200, 235",
        "500": "0, 150, 200",
        "600": "0, 125, 170",
        "700": "0, 100, 135",
        "800": "0, 70, 100",
        "900": "0, 45, 70",
        "text": "220, 235, 245",
      },
      secondary: {
        DEFAULT: "8, 20, 30",
        "100": "48, 66, 86",
        "200": "40, 58, 78",
        "300": "32, 50, 70",
        "400": "26, 42, 60",
        "500": "20, 34, 52",
        "600": "16, 28, 44",
        "700": "13, 23, 38",
        "800": "10, 18, 32",
        "900": "7, 14, 26",
        "text": "165, 190, 210",
      },
    },
    "forest-camp": {
      tertiary: "110, 120, 110",
      buttonTextColor: "20, 25, 20",
      logo: "255, 190, 60", // warm ember
      borderRadius: "medium",
      warning: {
        Foreground: "255, 200, 100",
        Background: "36, 32, 20",
      },
      error: {
        Foreground: "230, 90, 80",
        Background: "38, 22, 22",
      },
      success: {
        Foreground: "110, 200, 110",
        Background: "16, 36, 22",
      },
      primary: {
        DEFAULT: "34, 139, 94", // forest green
        "100": "225, 245, 235",
        "200": "200, 235, 220",
        "300": "170, 220, 200",
        "400": "120, 190, 160",
        "500": "34, 139, 94",
        "600": "26, 115, 78",
        "700": "20, 92, 63",
        "800": "14, 68, 47",
        "900": "9, 46, 32",
        "text": "230, 235, 230",
      },
      secondary: {
        DEFAULT: "22, 26, 24", // deep pine
        "100": "64, 76, 69",
        "200": "56, 68, 62",
        "300": "48, 60, 55",
        "400": "40, 52, 48",
        "500": "33, 44, 41",
        "600": "27, 36, 34",
        "700": "22, 30, 28",
        "800": "18, 25, 23",
        "900": "14, 20, 18",
        "text": "175, 190, 180",
      },
    },
  };
  