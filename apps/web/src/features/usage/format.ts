import type { UsageTotals } from '@simple/contracts'
import type { Locale } from '@simple/i18n'

export type Measure = 'runs' | 'tokens'
export const MEASURES: readonly Measure[] = ['runs', 'tokens']

export const tokensOf = ({ inputTokens, outputTokens }: UsageTotals) => inputTokens + outputTokens
export const measured = (row: UsageTotals, measure: Measure) =>
  measure === 'runs' ? row.runs : tokensOf(row)

/** Số lớn viết gọn: 12.345 thành 12,3 N hoặc 12.3K. */
export const compact = (value: number, locale: Locale) =>
  new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value)

export const money = (usd: number, locale: Locale) =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    // Một lượt có thể chỉ tốn vài phần trăm xu.
    maximumFractionDigits: usd < 1 ? 4 : 2,
  }).format(usd)

export function duration(seconds: number, locale: Locale): string {
  const minutes = seconds >= 60
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: minutes ? 'minute' : 'second',
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(minutes ? seconds / 60 : seconds)
}

/** `day` là ngày theo lịch, không có giờ, nên đọc và viết đều theo UTC để không lệch ngày. */
export const dayName = (day: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  )
