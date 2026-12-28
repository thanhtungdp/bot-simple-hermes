import { en } from './en'
import { type MessageKey, vi } from './vi'

export { findMatches, snippetOf } from './highlight'
export { plainText, previewOf } from './preview'
export type { MessageKey } from './vi'
export type Locale = 'vi' | 'en'
export const LOCALES: { id: Locale; name: string }[] = [
  { id: 'vi', name: 'Tiếng Việt' },
  { id: 'en', name: 'English' },
]

export type Params = Record<string, string | number>
export type Translate = (key: MessageKey, params?: Params) => string

export type Dictionary = Record<MessageKey, string>

/** Web chỉ tải ngôn ngữ đang dùng rồi gọi hàm này. */
export const translatorOf =
  (dictionary: Dictionary): Translate =>
  (key, params) =>
    dictionary[key].replace(/\{(\w+)\}/g, (whole, name: string) => String(params?.[name] ?? whole))

const DICTIONARIES: Record<Locale, Dictionary> = { vi, en }

/** Có sẵn mọi ngôn ngữ, dùng cho máy chủ và app. */
export const createTranslator = (locale: Locale): Translate => translatorOf(DICTIONARIES[locale])

/** Dựng bộ định dạng ngày rất tốn trên điện thoại, nên mỗi kiểu chỉ dựng một lần. */
const formatters = new Map<string, Intl.DateTimeFormat>()
function dates(locale: Locale, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = locale + JSON.stringify(options)
  const known = formatters.get(key)
  if (known) return known
  const made = new Intl.DateTimeFormat(locale, options)
  formatters.set(key, made)
  return made
}

/** Hôm nay thì hiện giờ, khác ngày thì hiện ngày. */
export function shortTime(iso: string, locale: Locale, now = new Date()): string {
  const date = new Date(iso)
  const sameDay = date.toDateString() === now.toDateString()
  return dates(
    locale,
    sameDay ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit' },
  ).format(date)
}

export const clockTime = (iso: string, locale: Locale) =>
  dates(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export const momentLabel = (iso: string, locale: Locale) =>
  dates(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

export const dayLabel = (iso: string, locale: Locale) =>
  dates(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(new Date(iso).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  }).format(new Date(iso))

const SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

export function fileSize(bytes: number, locale: Locale): string {
  const step = Math.min(3, Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)))
  const digits = step > 1 ? 1 : 0
  // Làm tròn trước: iPhone bỏ qua `maximumFractionDigits` khi có đơn vị và ghi "47,083 kB".
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: SIZE_UNITS[step],
    unitDisplay: step === 0 ? 'long' : 'short',
    maximumFractionDigits: digits,
  }).format(Number((bytes / 1024 ** step).toFixed(digits)))
}

export function detectLocale(languages: readonly string[]): Locale {
  const match = languages.map((l) => l.slice(0, 2)).find((l) => l === 'vi' || l === 'en')
  return (match as Locale | undefined) ?? 'vi'
}

/** Bỏ dấu để gõ "bao gia" vẫn tìm ra "Báo Giá". */
export const searchKey = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
