export const TEXT_FONTS = [
  { id: 'be', name: 'Be Vietnam Pro', family: "'Be Vietnam Pro', system-ui, sans-serif" },
  { id: 'lexend', name: 'Lexend', family: "'Lexend Variable', system-ui, sans-serif" },
  { id: 'roboto', name: 'Roboto', family: "'Roboto Variable', system-ui, sans-serif" },
  { id: 'serif', name: 'Noto Serif', family: "'Noto Serif Variable', Georgia, serif" },
] as const

/** Cách hiện chữ trong khung chat. */
export interface ReadingStyle {
  size: number
  font: (typeof TEXT_FONTS)[number]['id']
  bold: boolean
  clear: boolean
}

export const DEFAULT_READING = {
  size: 17,
  font: 'be',
  bold: false,
  clear: false,
} as const satisfies ReadingStyle

/** Nền rõ: chữ gần đen, nền sáng trơn và tin có viền, dù đang dùng theme nào. */
const CLEAR = {
  '--s-ink': '#05080F',
  '--s-muted': '#2C3647',
  '--s-wall': '#E3E9F1',
  '--s-bubble-them': '#FFFFFF',
  '--s-bubble-edge': '#8A96A8',
  '--s-pane': '#FFFFFF',
  '--s-pane-edge': '#AEB9C9',
  '--s-card': '#FFFFFF',
}

export function readingVariables(style: ReadingStyle): Record<string, string> {
  const { size, font, bold, clear } = style
  const family = (TEXT_FONTS.find(({ id }) => id === font) ?? TEXT_FONTS[0]).family
  return {
    '--s-text-size': `${size}px`,
    '--s-text-font': family,
    '--s-text-weight': bold ? '600' : '400',
    ...(clear ? CLEAR : {}),
  }
}
