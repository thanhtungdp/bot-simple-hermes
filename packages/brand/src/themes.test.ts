import { describe, expect, it } from 'vitest'
import { THEMES, type ThemeTokens } from './themes'

const luminance = (hex: string) => {
  const channel = (index: number) => {
    const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
}
const contrast = (a: string, b: string) => {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** Nền chuyển màu thì chữ phải đọc được trên mọi màu trong đó. Màu trong suốt thì bỏ qua. */
const colorsIn = (value: string) => value.match(/#[0-9a-f]{6}/gi) ?? []

const TEXT_PAIRS: [keyof ThemeTokens, keyof ThemeTokens][] = [
  ['ink', 'surface'],
  ['selectedInk', 'selected'],
  ['selectedAccent', 'selected'],
  ['muted', 'surface'],
  ['muted', 'hover'],
  ['muted', 'wall'],
  ['selectedMuted', 'selected'],
  ['accent', 'surface'],
  ['accent', 'secondary'],
  ['onAccent', 'accent'],
  ['railInk', 'rail'],
  ['railActiveInk', 'railActive'],
  ['bubbleMeInk', 'bubbleMe'],
  ['ink', 'bubbleThem'],
  ['onSignal', 'danger'],
  ['danger', 'dangerSoft'],
  ['danger', 'surface'],
]

describe.each(THEMES)('theme $id', ({ tokens }) => {
  it.each(TEXT_PAIRS)('%s đọc rõ trên nền %s', (text, background) => {
    for (const color of colorsIn(tokens[background])) {
      expect(contrast(tokens[text], color), color).toBeGreaterThanOrEqual(4.5)
    }
  })
})
