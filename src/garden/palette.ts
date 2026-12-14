// The inks of each hour. Like a printmaker who prints the same block many
// times, only the colours change during the day.

export type Rgb = [number, number, number]

const KEYS = ['sky', 'far', 'near', 'earth', 'leaf', 'petal', 'petalDeep', 'seed', 'ink', 'tint'] as const
export type Palette = Record<(typeof KEYS)[number], Rgb>

const PRINTS: [number, Record<keyof Palette, string>][] = [
  // hour, then sky, hills, soil, leaves, petals, seeds, ink and the light
  [0, p('#22358c', '#2b4fa3', '#1f7a83', '#8c2f4f', '#1f8a70', '#ffc928', '#e07f1f', '#a5521e', '#0d1533', '#c3cdf5')],
  [5, p('#3a4aa8', '#5860b8', '#2f8a90', '#a8364f', '#238f72', '#ffc928', '#e6851f', '#a5521e', '#101a3c', '#cfd0f2')],
  [7, p('#ff9f86', '#f3708a', '#3f9c93', '#e0503f', '#2f9a63', '#ffcf2e', '#f08c1e', '#b4551a', '#17203d', '#fff0dc')],
  [8.4, p('#ffdc7d', '#f58268', '#369c8f', '#e8553d', '#2c9d5e', '#ffd024', '#f2921a', '#b4551a', '#17203d', '#fff6dc')],
  [10, p('#8ad9cf', '#f7a15a', '#2f9d8f', '#ee5a3c', '#2aa05a', '#ffd21c', '#f59a16', '#b4551a', '#17203d', '#fffbea')],
  [14, p('#7fd3d8', '#f59a5c', '#2b988f', '#ec5639', '#27995a', '#ffd21c', '#f59a16', '#b4551a', '#17203d', '#fffbea')],
  [16.4, p('#ffe089', '#f28356', '#2c938c', '#e54f38', '#2a9457', '#ffcf1b', '#f39214', '#b04f19', '#17203d', '#fff5dc')],
  [17.8, p('#ffb04f', '#ef6a52', '#2c8d88', '#dc4638', '#2c8f55', '#ffcb1a', '#f08a12', '#a84c18', '#17203d', '#fff0cf')],
  [19.2, p('#f4705c', '#b8406f', '#2b6f86', '#b93549', '#24825f', '#ffc31e', '#e67a18', '#9c4420', '#141b3a', '#ffe2c9')],
  [20.8, p('#473f9e', '#5a3f94', '#256b86', '#97304f', '#1f8a70', '#ffc928', '#e07f1f', '#a5521e', '#0f1736', '#cdc8f2')],
  [24, p('#22358c', '#2b4fa3', '#1f7a83', '#8c2f4f', '#1f8a70', '#ffc928', '#e07f1f', '#a5521e', '#0d1533', '#c3cdf5')],
]

function p(...c: string[]) {
  return Object.fromEntries(KEYS.map((key, i) => [key, c[i === 7 ? 7 : i]])) as Record<keyof Palette, string>
}

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb

export function paletteAt(hour: number): Palette {
  const i = Math.max(
    1,
    PRINTS.findIndex(([h]) => h >= hour),
  )
  const [h0, a] = PRINTS[i - 1]
  const [h1, b] = PRINTS[i]
  const t = (hour - h0) / (h1 - h0)
  const mix = (key: keyof Palette) => {
    const from = rgb(a[key])
    const to = rgb(b[key])
    return from.map((v, k) => v + (to[k] - v) * t) as Rgb
  }
  return Object.fromEntries(KEYS.map((key) => [key, mix(key)])) as Palette
}

const luminance = (c: Rgb) =>
  c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)

/** True when the sky is so dark that the letters on it have to be light. */
export const isDark = (sky: Rgb) => luminance(sky) < 0.18

export const css = (c: Rgb) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`

/** Where the sun or the moon is: x from -1 (left) to 1 (right), y from 0 to 1. */
export function lampAt(hour: number) {
  const day = hour >= 6 && hour < 19.5
  const along = day ? (hour - 6) / 13.5 : ((hour - 19.5 + 24) % 24) / 10.5
  return { day, x: -Math.cos(along * Math.PI), y: Math.sin(along * Math.PI) }
}
