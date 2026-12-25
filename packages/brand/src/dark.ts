import type { Theme, ThemeTokens } from './theme-tokens'

/** Màu gốc của nền tối. Mỗi theme chỉ đổi màu nhấn, tin của mình và nền khung chat. */
const NIGHT = '#1A1D23'

/** Pha `amount` phần màu vào nền. Tính sẵn ra mã màu để kiểm tra được độ tương phản. */
export function blend(hex: string, base: string, amount: number): string {
  const channel = (index: number) => {
    const at = (value: string) => Number.parseInt(value.slice(1 + index * 2, 3 + index * 2), 16)
    return Math.round(at(base) + (at(hex) - at(base)) * amount)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

interface Night {
  accent: string
  /** Nền khung chat của theme phẳng, và màu đáy của theme Liquid. */
  wall: string
  bubbleMe: string
  bubbleMeInk: string
  rail?: string
}

const NIGHTS: Record<string, Night> = {
  whatsapp: { accent: '#4FD1A1', wall: '#0D1411', bubbleMe: '#17503C', bubbleMeInk: '#EAF8F0' },
  simple: { accent: '#E2E4EA', wall: '#101215', bubbleMe: '#574728', bubbleMeInk: '#FBF3E4' },
  zalo: {
    accent: '#82B3FF',
    wall: '#0C121B',
    bubbleMe: '#1D4585',
    bubbleMeInk: '#F1F6FF',
    rail: '#12284D',
  },
  messenger: { accent: '#BBA1FF', wall: '#111015', bubbleMe: '#6432D1', bubbleMeInk: '#FFFFFF' },
  telegram: {
    accent: '#79C1F0',
    wall: '#0D1620',
    bubbleMe: '#2A5480',
    bubbleMeInk: '#F2F8FD',
    rail: '#16212C',
  },
}

const flatTokens = ({ accent, wall, bubbleMe, bubbleMeInk, rail }: Night): ThemeTokens => ({
  ink: '#ECEEF2',
  muted: '#A8AEBA',
  line: '#2D323B',
  accent,
  onAccent: '#0E1115',
  surface: NIGHT,
  wall,
  rail: rail ?? '#14171C',
  railInk: '#ECEEF2',
  railActive: blend(accent, rail ?? '#14171C', 0.18),
  railActiveInk: accent,
  logo: accent,
  logoFace: '#0E1115',
  hover: '#262A32',
  selected: blend(accent, NIGHT, 0.17),
  selectedInk: '#FFFFFF',
  selectedMuted: '#C2C8D3',
  selectedAccent: accent,
  field: '#14171C',
  fieldLine: '#717886',
  secondary: '#2B3039',
  bubbleMe,
  bubbleMeInk,
  bubbleThem: '#242932',
  bubbleEdge: 'transparent',
  bubbleRadius: '16px',
  fileMe: 'rgba(0, 0, 0, 0.32)',
  fileThem: '#2F353F',
  danger: '#FF9086',
  dangerSoft: '#3B1F1D',
  success: '#5FD69B',
  onSignal: '#1A0B09',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: '0 8px 28px rgba(0, 0, 0, 0.55)',
  row: 'color-mix(in srgb, var(--s-wall) 60%, transparent)',
  card: NIGHT,
  pane: NIGHT,
  paneEdge: '#2D323B',
  paneShadow: 'none',
})

/** Các mảng kính tối nổi trên quầng màu của theme. */
const liquidTokens = (night: Night): ThemeTokens => {
  const { accent, wall, bubbleMe } = night
  const glow = (at: string, radius: number, amount: number) =>
    `radial-gradient(circle at ${at}, ${blend(accent, wall, amount)}, transparent ${radius}px)`
  return {
    ...flatTokens(night),
    line: 'rgba(190, 205, 235, 0.14)',
    wall: [
      glow('88% 12%', 380, 0.24),
      glow('30% 104%', 520, 0.2),
      `linear-gradient(150deg, ${blend(accent, wall, 0.08)}, ${wall} 55%, ${blend(accent, wall, 0.12)})`,
    ].join(', '),
    rail: NIGHT,
    railActive: blend(accent, NIGHT, 0.17),
    hover: blend(accent, NIGHT, 0.08),
    secondary: blend(accent, NIGHT, 0.11),
    bubbleMe: `linear-gradient(180deg, ${blend('#FFFFFF', bubbleMe, 0.06)}, ${bubbleMe})`,
    bubbleThem: 'rgba(38, 44, 54, 0.86)',
    bubbleRadius: '20px',
    row: blend(accent, NIGHT, 0.06),
    card: 'rgba(28, 32, 40, 0.8)',
    pane: 'linear-gradient(160deg, rgba(28, 32, 40, 0.8), rgba(24, 27, 34, 0.6))',
    paneEdge: 'rgba(255, 255, 255, 0.1)',
    paneShadow: 'inset 1px 1px 1px rgba(255, 255, 255, 0.08), 0 10px 34px rgba(0, 0, 0, 0.35)',
  }
}

/** Bản tối của một theme: giữ tên, dáng tin và hình vẽ, chỉ đổi màu. */
export function darkOf(theme: Theme): Theme {
  const night = NIGHTS[theme.id.split('-')[0] ?? '']
  if (!night) throw new Error(`Theme ${theme.id} chưa có màu nền tối`)
  const tokens = theme.style === 'liquid' ? liquidTokens(night) : flatTokens(night)
  const { previewWall: _, ...rest } = theme
  return { ...rest, dark: true, tokens: { ...tokens, bubbleRadius: theme.tokens.bubbleRadius } }
}
