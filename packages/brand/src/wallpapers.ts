import { blend } from './dark'
import { type Pattern, patternLayer } from './patterns'
import type { Theme } from './theme-tokens'

export interface Wallpaper {
  id: string
  name: { vi: string; en: string }
  /** `theme` là hình đi kèm theme đang dùng. */
  pattern: Pattern | 'theme' | null
  /** Các màu chuyển từ trên xuống. Trống thì giữ màu nền của theme. */
  colors?: readonly [string, string, string]
  /** Màu nét vẽ. Trống thì lấy màu nhấn của theme. */
  ink?: string
}

/** Lựa chọn đầu tiên là mặc định. */
export const WALLPAPERS = [
  { id: 'auto', name: { vi: 'Theo theme', en: 'Match theme' }, pattern: 'theme' },
  { id: 'plain', name: { vi: 'Nền trơn', en: 'Plain' }, pattern: null },
  { id: 'doodle', name: { vi: 'Nét vẽ', en: 'Doodles' }, pattern: 'doodle' },
  { id: 'leaves', name: { vi: 'Lá', en: 'Leaves' }, pattern: 'leaves' },
  { id: 'waves', name: { vi: 'Sóng', en: 'Waves' }, pattern: 'waves' },
  { id: 'dots', name: { vi: 'Chấm bi', en: 'Dots' }, pattern: 'dots' },
  {
    id: 'mint',
    name: { vi: 'Bạc hà', en: 'Mint' },
    pattern: 'leaves',
    colors: ['#E3F5EA', '#EAF6E4', '#D5EEE3'],
    ink: '#1B7F4B',
  },
  {
    id: 'sky',
    name: { vi: 'Trời xanh', en: 'Sky' },
    pattern: 'waves',
    colors: ['#DDEEFF', '#EAF4FF', '#D3E6FB'],
    ink: '#0059DB',
  },
  {
    id: 'lavender',
    name: { vi: 'Oải hương', en: 'Lavender' },
    pattern: 'hearts',
    colors: ['#EFE6FF', '#F6EFFF', '#E4E3FF'],
    ink: '#6A2BE0',
  },
  {
    id: 'peach',
    name: { vi: 'Hồng đào', en: 'Peach' },
    pattern: 'hearts',
    colors: ['#FFE9E1', '#FFF0E8', '#FFE1E6'],
    ink: '#C2410C',
  },
  {
    id: 'sand',
    name: { vi: 'Cát', en: 'Sand' },
    pattern: 'doodle',
    colors: ['#F6EEDC', '#F8F2E4', '#EFE4CC'],
    ink: '#8A5A00',
  },
  {
    id: 'mist',
    name: { vi: 'Sương', en: 'Mist' },
    pattern: 'grid',
    colors: ['#E9EDF2', '#F0F3F6', '#E1E7EE'],
    ink: '#33475B',
  },
] as const satisfies readonly Wallpaper[]

export const DEFAULT_WALLPAPER = WALLPAPERS[0].id

/** Hình nền lạ, ví dụ của bản mới hơn, thì dùng mặc định. */
export const wallpaperById = (id: string | null | undefined): Wallpaper =>
  WALLPAPERS.find((item) => item.id === id) ?? WALLPAPERS[0]

const OPACITY = 0.09

/** Hình nền theo sáng tối: ở nền tối, các màu nhạt đổi thành màu đậm cùng tông. */
export function paperOf(wallpaper: Wallpaper, theme: Theme): Wallpaper {
  const { ink, colors, ...rest } = wallpaper
  if (!theme.dark || !ink || !colors) return wallpaper
  const deep = (amount: number) => blend(ink, '#0D1014', amount)
  return { ...rest, colors: [deep(0.26), deep(0.16), deep(0.32)] }
}

/** Giá trị `background` của khung chat. `scale` để vẽ thu nhỏ trong ô xem trước. */
export function wallpaperBackground(wallpaper: Wallpaper, theme: Theme, scale = 1): string {
  const { pattern, colors, ink } = paperOf(wallpaper, theme)
  const shape = pattern === 'theme' ? theme.pattern : pattern
  // Theme Liquid đã có nền màu phủ cả app, nên khung chat chỉ cần nét vẽ trong suốt.
  const own = theme.style === 'liquid' ? 'none' : theme.tokens.wall
  const base = colors ? `linear-gradient(160deg, ${colors.join(', ')})` : own
  if (!shape) return base
  return `${patternLayer(shape, ink ?? theme.tokens.accent, OPACITY, scale)}, ${base}`
}
