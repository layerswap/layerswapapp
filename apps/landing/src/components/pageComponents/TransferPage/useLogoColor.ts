import { useEffect, useState } from 'react'

// Lightest the colour has to be (HSL lightness) to read as text on the dark cards.
const minLightness = 0.68
const size = 24
const hues = 24
const cache = new Map<string, Promise<string | null>>()

// The main colour of a logo, or null for a black, white or grey one. The pixels are grouped by hue, the more
// colourful ones counting for more, and the biggest group is averaged.
function mainColor(pixels: Uint8ClampedArray): string | null {
    const groups = Array.from({ length: hues }, () => ({ weight: 0, r: 0, g: 0, b: 0 }))
    let visible = 0
    for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b, alpha] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]
        if (alpha < 128) continue
        visible++
        const max = Math.max(r, g, b), chroma = max - Math.min(r, g, b)
        if (chroma < 40) continue
        const hue = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4
        const group = groups[Math.floor(hue / 6 * hues) % hues]
        group.weight += chroma
        group.r += r * chroma
        group.g += g * chroma
        group.b += b * chroma
    }
    const main = groups.reduce((a, b) => b.weight > a.weight ? b : a)
    // Less than about 3% of the logo in full colour is not its colour.
    if (main.weight < visible * 255 * 0.03) return null
    const [r, g, b] = [main.r, main.g, main.b].map(sum => sum / main.weight / 255)
    const max = Math.max(r, g, b), min = Math.min(r, g, b), chroma = max - min
    const lightness = (max + min) / 2
    const hue = 60 * (max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4)
    const saturation = chroma / (1 - Math.abs(2 * lightness - 1))
    return `hsl(${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(Math.max(lightness, minLightness) * 100)}%)`
}

async function readColor(logo: string): Promise<string | null> {
    const image = new Image()
    // The logo CDN allows reading its images from any site.
    image.crossOrigin = 'anonymous'
    image.src = logo
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null
    context.drawImage(image, 0, 0, size, size)
    return mainColor(context.getImageData(0, 0, size, size).data)
}

/** A network's own colour, read from its logo in the browser and light enough for text on a dark card. Null until it
    is read, and when the logo has no colour or cannot be read. */
export default function useLogoColor(logo: string | null): string | null {
    const [color, setColor] = useState<string | null>(null)
    useEffect(() => {
        if (!logo) return
        let current = true
        const result = cache.get(logo) ?? readColor(logo).catch(() => null)
        cache.set(logo, result)
        result.then(value => { if (current) setColor(value) })
        return () => { current = false }
    }, [logo])
    return color
}
