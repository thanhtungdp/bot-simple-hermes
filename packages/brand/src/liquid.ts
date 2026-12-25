import type { Theme, ThemeTokens } from './theme-tokens'

/** Pha màu với trắng. Tính sẵn ra mã màu để kiểm tra được độ tương phản. */
function tint(hex: string, amount: number): string {
  const channel = (index: number) => {
    const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16)
    return Math.round(255 + (value - 255) * amount)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

interface WallColors {
  /** Quầng góc trên, quầng đáy, quầng sáng góc trái, rồi ba màu chuyển của nền. */
  sun: string
  hill: string
  glow: string
  sky: readonly [string, string, string]
}

/** Quầng màu mờ dần. Viền sắc nét sẽ lộ ra dưới danh sách và tranh chỗ với tin nhắn. */
const disc = (color: string, at: string, radius: number) =>
  `radial-gradient(circle at ${at}, ${color}, transparent ${radius}px)`

const wall = ({ sun, hill, glow, sky }: WallColors) =>
  [
    disc(sun, '88% 12%', 380),
    disc(hill, '30% 104%', 520),
    `radial-gradient(circle at 6% 8%, ${glow}, transparent 420px)`,
    `linear-gradient(150deg, ${sky[0]}, ${sky[1]} 48%, ${sky[2]})`,
  ].join(', ')

const previewWall = ({ sun, hill, glow, sky }: WallColors) =>
  [disc(sun, '88% 10%', 40), `linear-gradient(150deg, ${glow}, ${sky[1]} 55%, ${hill})`].join(', ')

function liquid(input: {
  id: string
  name: Theme['name']
  accent: string
  pattern: Theme['pattern']
  wall: WallColors
  bubbleMe: string
  bubbleMeInk: string
}): Theme {
  const { accent } = input
  const tokens: ThemeTokens = {
    ink: '#121826',
    muted: '#3F495C',
    line: 'rgba(70, 85, 115, 0.18)',
    accent,
    onAccent: '#FFFFFF',
    surface: '#FFFFFF',
    wall: wall(input.wall),
    rail: '#FFFFFF',
    railInk: '#121826',
    railActive: tint(accent, 0.13),
    railActiveInk: accent,
    logo: accent,
    logoFace: '#FFFFFF',
    hover: tint(accent, 0.07),
    selected: tint(accent, 0.13),
    selectedInk: '#121826',
    selectedMuted: '#3F495C',
    selectedAccent: accent,
    field: '#FFFFFF',
    fieldLine: '#808B9C',
    secondary: tint(accent, 0.11),
    bubbleMe: input.bubbleMe,
    bubbleMeInk: input.bubbleMeInk,
    bubbleThem: 'rgba(255, 255, 255, 0.82)',
    bubbleEdge: 'transparent',
    bubbleRadius: '20px',
    fileMe: 'rgba(255, 255, 255, 0.72)',
    fileThem: '#EDF1F7',
    danger: '#B3261E',
    dangerSoft: '#FBE9E7',
    success: '#1B7F4B',
    onSignal: '#FFFFFF',
    overlay: 'rgba(18, 28, 52, 0.34)',
    shadow: '0 18px 50px rgba(28, 44, 84, 0.26)',
    row: tint(accent, 0.06),
    card: 'rgba(255, 255, 255, 0.8)',
    pane: 'linear-gradient(160deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.54))',
    paneEdge: 'rgba(255, 255, 255, 0.75)',
    paneShadow:
      'inset 1.5px 1.5px 1px rgba(255, 255, 255, 0.95), 0 10px 34px rgba(28, 44, 84, 0.14)',
  }
  const { id, name, pattern } = input
  return { id, name, style: 'liquid', pattern, tokens, previewWall: previewWall(input.wall) }
}

export const LIQUID_THEMES: readonly Theme[] = [
  liquid({
    id: 'zalo-liquid',
    name: { vi: 'Zalo Liquid', en: 'Zalo Liquid' },
    pattern: 'waves',
    accent: '#0059DB',
    wall: {
      sun: '#8FD3FF',
      hill: '#94C0FF',
      glow: '#A9C8FF',
      sky: ['#DCEBFF', '#EDF3FF', '#CFE3FF'],
    },
    bubbleMe: 'linear-gradient(180deg, #146BEC, #0059DB)',
    bubbleMeInk: '#FFFFFF',
  }),
  liquid({
    id: 'whatsapp-liquid',
    name: { vi: 'WhatsApp Liquid', en: 'WhatsApp Liquid' },
    pattern: 'doodle',
    accent: '#00694F',
    wall: {
      sun: '#F3DDA0',
      hill: '#7FD8B6',
      glow: '#A6E6CB',
      sky: ['#DDF2E6', '#F4F0E4', '#D3EBDD'],
    },
    bubbleMe: 'linear-gradient(180deg, #D9FBCF, #C2F2B8)',
    bubbleMeInk: '#0D2A1B',
  }),
  liquid({
    id: 'messenger-liquid',
    name: { vi: 'Messenger Liquid', en: 'Messenger Liquid' },
    pattern: 'hearts',
    accent: '#6A2BE0',
    wall: {
      sun: '#FFB3D6',
      hill: '#AEBEFF',
      glow: '#CDB2FF',
      sky: ['#EADFFF', '#F8F0FF', '#DCE4FF'],
    },
    bubbleMe: 'linear-gradient(120deg, #8A35F2, #1766F0)',
    bubbleMeInk: '#FFFFFF',
  }),
  liquid({
    id: 'telegram-liquid',
    name: { vi: 'Telegram Liquid', en: 'Telegram Liquid' },
    pattern: 'leaves',
    accent: '#1B6FA8',
    wall: {
      sun: '#C9E8A8',
      hill: '#8ACBEE',
      glow: '#A5D8F2',
      sky: ['#D6EDF8', '#EDF6EE', '#CBE7F4'],
    },
    bubbleMe: 'linear-gradient(180deg, #E6FAD3, #D0F2B5)',
    bubbleMeInk: '#14290A',
  }),
]
