import type { Pattern } from './patterns'
import { type ReadingStyle, readingVariables } from './reading'
import type { Theme, ThemeTokens } from './theme-tokens'
import { paperOf, type Wallpaper } from './wallpapers'

/** Theme cho React Native, nơi không có biến CSS và `color-mix`. */
export interface NativeTheme extends Omit<ThemeTokens, 'bubbleRadius'> {
  id: string
  liquid: boolean
  dark: boolean
  bubbleRadius: number
  /** Nền chuyển màu cho cả app. Trống khi nền chỉ một màu. */
  backdrop: string | undefined
  /** Nền của thanh tab nổi. */
  dock: string
  /** Danh sách mờ dần khi trôi xuống sau thanh tab. Trống khi nền là kính. */
  dockFade: string | undefined
  /** Màu ở mép trên khung chat, để tin nhắn tan dần vào đó khi trôi dưới đầu trang. */
  sky: string
  /** Nét vẽ phía sau tin nhắn. Hình là ảnh PNG lặp lại, màu tô lúc hiện. */
  sheet: { pattern: Pattern; color: string } | undefined
}

const SHEET_OPACITY = 0.09

const alpha = (hex: string, amount: number) =>
  `${hex}${Math.round(amount * 255)
    .toString(16)
    .padStart(2, '0')}`

/** Đậm ở mép trên rồi tan dần xuống, cho nội dung trôi bên dưới thanh nổi. */
export const fadeDown = (hex: string) =>
  `linear-gradient(to bottom, ${alpha(hex, 0.96)}, ${alpha(hex, 0.8)} 60%, ${alpha(hex, 0)})`

/** Màu gốc của nền chuyển màu, bỏ qua các quầng sáng nằm đè lên nó. */
const baseOf = (paint: string) => /(?:linear-gradient\([^#]*|^)(#[0-9a-f]{6})/i.exec(paint)?.[1]

const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

export function nativeTheme(theme: Theme, reading: ReadingStyle, paper: Wallpaper) {
  const { tokens, dark = false } = theme
  const wallpaper = paperOf(paper, theme)
  const glass = (amount: number) =>
    dark ? `rgba(24, 27, 34, ${amount})` : `rgba(255, 255, 255, ${amount})`
  const shape = wallpaper.pattern === 'theme' ? theme.pattern : wallpaper.pattern
  const liquid = theme.style === 'liquid'
  // Nền rõ ghi đè vài màu của theme, dùng chung một bảng với web.
  const clear = Object.fromEntries(
    Object.entries(readingVariables(reading, dark))
      .filter(([, value]) => value.startsWith('#'))
      .map(([name, value]) => [camel(name.slice(4)), value]),
  ) as Partial<ThemeTokens>
  const own = liquid ? tokens.wall : undefined
  const chosen = wallpaper.colors && `linear-gradient(160deg, ${wallpaper.colors.join(', ')})`
  const pane = clear.pane ?? tokens.pane
  const native: NativeTheme = {
    ...tokens,
    row: liquid ? tokens.row : alpha(tokens.wall, 0.6),
    // Kính mờ chồng nhiều lớp làm chậm máy yếu, nên trên điện thoại chỉ là một lớp trong.
    pane: liquid ? glass(0.72) : tokens.pane,
    paneShadow: 'none',
    // Trên nền tối, thanh nổi phải sáng hơn danh sách bên dưới và kín hẳn thì mới tách ra được.
    dock: dark ? tokens.fileThem : liquid ? glass(0.92) : alpha(tokens.surface, 0.96),
    dockFade: liquid
      ? undefined
      : `linear-gradient(to bottom, ${alpha(pane, 0)}, ${alpha(pane, 0.9)} 70%)`,
    wall: liquid ? tokens.secondary : tokens.wall,
    ...clear,
    bubbleRadius: Number.parseInt(tokens.bubbleRadius, 10),
    id: theme.id,
    dark,
    liquid,
    backdrop: reading.clear ? undefined : (chosen ?? own),
    sky:
      baseOf(clear.wall ?? (reading.clear ? undefined : chosen) ?? tokens.wall) ?? tokens.surface,
    sheet:
      shape && !reading.clear
        ? { pattern: shape, color: alpha(wallpaper.ink ?? tokens.accent, SHEET_OPACITY) }
        : undefined,
  }
  return native
}
