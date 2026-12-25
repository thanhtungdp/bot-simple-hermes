import type { Pattern } from './patterns'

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
  /** Viền của tin nhắn, chỉ hiện khi bật nền rõ. */
  bubbleEdge: string
  fileMe: string
  fileThem: string
  danger: string
  dangerSoft: string
  success: string
  onSignal: string
  overlay: string
  shadow: string
  bubbleRadius: string
  /** Nền các dòng nằm trong một thẻ. */
  row: string
  card: string
  /** Các mảng lớn của app: thanh bên, danh sách, đầu trang, ô nhập. */
  pane: string
  paneEdge: string
  paneShadow: string
}

export interface Theme {
  id: string
  /** Phẳng: các mảng sát nhau. Liquid: các mảng kính nổi trên nền màu. */
  style: 'flat' | 'liquid'
  name: { vi: string; en: string }
  /** Bản nền tối của theme. */
  dark?: boolean
  tokens: ThemeTokens
  /** Nét vẽ mặc định phía sau tin nhắn. */
  pattern: Pattern
  /** Nền vẽ riêng cho ô xem trước, vì hình trên nền thật quá lớn so với ô nhỏ. */
  previewWall?: string
}
