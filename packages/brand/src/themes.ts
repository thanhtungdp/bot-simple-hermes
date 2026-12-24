export interface ThemeTokens {
  ink: string
  muted: string
  line: string
  accent: string
  onAccent: string
  surface: string
  wall: string
  rail: string
  railInk: string
  railActive: string
  railActiveInk: string
  logo: string
  logoFace: string
  hover: string
  selected: string
  selectedInk: string
  selectedMuted: string
  selectedAccent: string
  field: string
  fieldLine: string
  secondary: string
  bubbleMe: string
  bubbleMeInk: string
  bubbleThem: string
  fileMe: string
  fileThem: string
  danger: string
  dangerSoft: string
  success: string
  onSignal: string
  overlay: string
  shadow: string
  bubbleRadius: string
}

export interface Theme {
  id: string
  name: { vi: string; en: string }
  tokens: ThemeTokens
}

/** Phần chung của các theme phẳng. Theme mới chỉ cần khai báo chỗ khác biệt. */
const FLAT: ThemeTokens = {
  ink: '#1B1B1E',
  muted: '#56585F',
  line: '#DCDCE0',
  accent: '#1F1F23',
  onAccent: '#FFFFFF',
  surface: '#FFFFFF',
  wall: '#F5F5F6',
  rail: '#F1F2F4',
  railInk: '#1B1B1E',
  railActive: '#DDDDE1',
  railActiveInk: '#1F1F23',
  logo: '#1F1F23',
  logoFace: '#FFFFFF',
  hover: '#EFF0F3',
  selected: '#DDDDE1',
  selectedInk: '#1B1B1E',
  selectedMuted: '#56585F',
  selectedAccent: '#1F1F23',
  field: '#FFFFFF',
  fieldLine: '#8A8B93',
  secondary: '#E6E6EA',
  bubbleMe: '#D3BA90',
  bubbleMeInk: '#1B1712',
  bubbleThem: '#FFFFFF',
  fileMe: 'rgba(255, 255, 255, 0.72)',
  fileThem: '#F0F1F4',
  danger: '#B3261E',
  dangerSoft: '#FBE9E7',
  success: '#1B7F4B',
  onSignal: '#FFFFFF',
  overlay: 'rgba(18, 24, 38, 0.42)',
  shadow: '0 6px 24px rgba(0, 0, 0, 0.14)',
  bubbleRadius: '16px',
}

export const THEMES = [
  {
    id: 'whatsapp-flat',
    name: { vi: 'WhatsApp tối giản', en: 'WhatsApp minimal' },
    tokens: {
      ...FLAT,
      accent: '#00694F',
      railActive: '#D7E9E0',
      railActiveInk: '#00694F',
      logo: '#00694F',
      selected: '#E1EFE8',
      selectedAccent: '#00694F',
      wall: '#EFE9DF',
      bubbleMe: '#D3F5CA',
      bubbleMeInk: '#0D2A1B',
      bubbleRadius: '10px',
    },
  },
  {
    id: 'simple',
    name: { vi: 'Trung tính', en: 'Neutral' },
    tokens: {
      ...FLAT,
      rail: '#E9E9EC',
      hover: '#E9E9EC',
      bubbleRadius: '22px',
    },
  },
  {
    id: 'zalo-flat',
    name: { vi: 'Zalo tối giản', en: 'Zalo minimal' },
    tokens: {
      ...FLAT,
      accent: '#0059DB',
      rail: '#0059DB',
      railInk: '#FFFFFF',
      railActive: '#2470E0',
      railActiveInk: '#FFFFFF',
      logo: '#FFFFFF',
      logoFace: '#0059DB',
      selected: '#E0ECFF',
      selectedAccent: '#0059DB',
      wall: '#E8ECF2',
      bubbleMe: '#CFE2FF',
      bubbleMeInk: '#0B1B33',
      bubbleRadius: '12px',
    },
  },
  {
    id: 'messenger-flat',
    name: { vi: 'Messenger tối giản', en: 'Messenger minimal' },
    tokens: {
      ...FLAT,
      accent: '#6A2BE0',
      rail: '#FFFFFF',
      railActive: '#EDE6FC',
      railActiveInk: '#6A2BE0',
      logo: '#6A2BE0',
      selected: '#EDE6FC',
      selectedAccent: '#6A2BE0',
      wall: '#FFFFFF',
      bubbleMe: '#6A2BE0',
      bubbleMeInk: '#FFFFFF',
      bubbleThem: '#EFF0F4',
      fileThem: '#FFFFFF',
      bubbleRadius: '22px',
    },
  },
  {
    id: 'telegram-flat',
    name: { vi: 'Telegram tối giản', en: 'Telegram minimal' },
    tokens: {
      ...FLAT,
      accent: '#1B6FA8',
      rail: '#26384A',
      railInk: '#FFFFFF',
      railActive: '#4D5C6B',
      railActiveInk: '#FFFFFF',
      logo: '#FFFFFF',
      logoFace: '#26384A',
      selected: '#1B6FA8',
      selectedInk: '#FFFFFF',
      selectedMuted: '#FFFFFF',
      selectedAccent: '#FFFFFF',
      secondary: '#EDF1F4',
      wall: '#CDDFE6',
      bubbleMe: '#E1F7CD',
      bubbleMeInk: '#14290A',
    },
  },
] as const satisfies readonly Theme[]

export const DEFAULT_THEME: Theme = THEMES[0]

/** Theme lạ, ví dụ của bản mới hơn, thì dùng theme mặc định. */
export const themeById = (id: string | undefined): Theme =>
  THEMES.find((theme) => theme.id === id) ?? DEFAULT_THEME

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** `bubbleMe` thành biến CSS `--s-bubble-me`. */
export const themeVariables = (theme: Theme): Record<string, string> =>
  Object.fromEntries(
    Object.entries(theme.tokens).map(([name, value]) => [`--s-${kebab(name)}`, value]),
  )
