import assert from 'node:assert/strict'
import test from 'node:test'
import Color from 'color'
import './esm.mjs'

const { THEME_COLORS } = await import('../dist/esm/theme/themeColors.js')
const { resolveAmountPresetColors } = await import('../dist/esm/theme/presetColors.js')
const { themeCssVariables } = await import('../dist/esm/theme/themeVariables.js')

const rgb = value => value.split(',').map(Number)
const contrast = (a, b) => Color(a).contrast(Color(b))
const background = (theme, opacity) => rgb(theme.secondary[300]).map((channel, index) => channel * opacity + rgb(theme.secondary[500])[index] * (1 - opacity))

for (const [name, theme] of Object.entries(THEME_COLORS)) {
    test(`${name}: preset labels and selection have sufficient contrast`, () => {
        const colors = resolveAmountPresetColors(theme.secondary, theme.primary)
        const selected = rgb(colors.selectedBackground)
        const track = background(theme, 0.35)
        assert.ok(contrast(selected, rgb(colors.selectedText)) >= 4.5, 'Selected label contrast')
        assert.ok(contrast(selected, track) >= 3, 'Selection must stand out from the track')
        assert.ok(contrast(rgb(colors.text), track) >= 4.5, 'Unselected enabled label contrast')
    })
}

test('theme variables carry the resolved colours for partial and default themes', () => {
    for (const theme of [undefined, { primary: { DEFAULT: '1, 2, 3' } }, THEME_COLORS.light, THEME_COLORS.ton]) {
        const css = themeCssVariables(theme)
        const palette = theme?.secondary ? theme : THEME_COLORS.default
        const colors = resolveAmountPresetColors(palette.secondary, palette.primary)
        for (const [token, key] of [['selected', 'selectedBackground'], ['selected-text', 'selectedText'], ['text', 'text']]) {
            assert.ok(css.includes(`--ls-colors-preset-${token}: ${colors[key]};`))
        }
    }
})

test('non-numeric custom CSS colours keep their original theme values', () => {
    const theme = THEME_COLORS.default
    const secondary = { ...theme.secondary, text: 'var(--custom-text)' }
    assert.deepEqual(resolveAmountPresetColors(secondary, theme.primary), {
        selectedBackground: secondary.text, selectedText: secondary[700],
        text: secondary.text,
    })
})
