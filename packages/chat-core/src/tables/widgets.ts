import type { IconName } from '@simple/brand'
import type { CellValue, Field, Widget, WidgetConfig, WidgetData } from '@simple/contracts'
import {
  type DateUnit,
  DEFAULT_CURRENCY,
  formatDate,
  formatNumber,
  kindOf,
  type WidgetType,
  withSymbol,
} from '@simple/contracts/table-values'
import type { MessageKey, Translate } from '@simple/i18n'
import { isSortable } from './field-types'

type Locale = 'vi' | 'en'

export const WIDGET_ICONS: Record<WidgetType, IconName> = {
  number: 'number',
  time: 'chart',
  bar: 'poll',
  list: 'listNumber',
}

export const isNumeric = (field: Field) => ['number', 'money'].includes(kindOf(field))

/** Cột dùng được cho phần `by` của từng loại ô. */
export function byFields(type: WidgetType, fields: readonly Field[]): Field[] {
  if (type === 'bar') {
    return fields.filter((field) => ['select', 'person', 'link', 'check'].includes(kindOf(field)))
  }
  return type === 'list' ? fields.filter(isSortable).slice().sort(numbersFirst) : []
}
const numbersFirst = (a: Field, b: Field) => Number(isNumeric(b)) - Number(isNumeric(a))
export const dateFieldsOf = (fields: readonly Field[]) =>
  fields.filter((field) => kindOf(field) === 'date')

const UNITS: Record<Locale, [number, string][]> = {
  vi: [
    [1e9, ' tỷ'],
    [1e6, ' tr'],
    [1e3, ' N'],
  ],
  en: [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ],
}

/** Số viết gọn cho trục và chỗ hẹp: 1.250.000.000 thành `1,25 tỷ`. */
export function shortNumber(value: number, locale: Locale): string {
  const [size, unit] = UNITS[locale].find(([from]) => Math.abs(value) >= from) ?? [1, '']
  if (Math.abs(value) < 10_000) return formatNumber(round(value), locale)
  return formatNumber(round(value / size), locale) + unit
}
const round = (value: number) => Math.round(value * 100) / 100

/** Đơn vị của các con số trong một ô. Máy chủ bản cũ không gửi đơn vị thì là tiền Việt. */
export const currencyIn = ({
  money,
  currency = DEFAULT_CURRENCY,
}: Pick<WidgetData, 'money'> & Partial<Pick<WidgetData, 'currency'>>) => (money ? currency : null)

/** Số trên ô lớn: từ một tỷ trở lên thì viết gọn, còn lại viết đủ. */
export function amountText(
  value: number,
  currency: string | null,
  locale: Locale,
  short = false,
): string {
  const small = !short && Math.abs(value) < 1e9
  const text = small ? formatNumber(round(value), locale) : shortNumber(value, locale)
  return withSymbol(text, currency, locale)
}

/** Giá trị trong danh sách đứng đầu. */
export function rowValueText(value: CellValue, currency: string | null, locale: Locale): string {
  if (typeof value === 'number') return amountText(value, currency, locale)
  if (typeof value === 'boolean') return value ? '✓' : ''
  if (typeof value !== 'string') return ''
  return /^\d{4}-\d\d-\d\d$/.test(value) ? formatDate(value) : value
}

/** Tên của một khoảng thời gian. `short` dùng cho trục. */
export function bucketText(key: string, unit: DateUnit, t: Translate, short = false): string {
  const [year = '', month = '', day = ''] = key.split('-')
  if (unit === 'year') return year
  if (unit === 'month') return short ? `${month}/${year.slice(2)}` : `${month}/${year}`
  if (short) return `${day}/${month}`
  return unit === 'week' ? t('dash.week', { date: formatDate(key) }) : formatDate(key)
}

/** Các mốc tròn trên trục, luôn có số 0. */
export function ticksOf(values: readonly (number | null)[], count = 4): number[] {
  const known = values.filter((value) => value !== null)
  const top = Math.max(0, ...known)
  const bottom = Math.min(0, ...known)
  if (top === bottom) return [0, 1]
  const rough = (top - bottom) / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find((size) => size * power >= rough) ?? 10) * power
  const first = Math.floor(bottom / step)
  const last = Math.ceil(top / step)
  // Nhân lại từ số nguyên, để 0,1 cộng dồn không ra 0,30000000000000004.
  return Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(12)),
  )
}

/** So với kỳ trước. Kỳ trước bằng 0 thì không có phần trăm nào đúng. */
export function changeOf(value: number | null, previous: number | null) {
  if (value === null || previous === null || previous === 0) return undefined
  const part = (value - previous) / Math.abs(previous)
  const percent = Math.abs(part) < 0.1 ? Math.round(Math.abs(part) * 1000) / 10 : undefined
  return {
    way: part > 0 ? ('up' as const) : part < 0 ? ('down' as const) : ('same' as const),
    percent: percent ?? Math.round(Math.abs(part) * 100),
    /** Tăng quá nhiều thì phần trăm khó hiểu, nói gấp mấy lần. */
    times: part >= 9 ? Math.round(part + 1) : undefined,
  }
}

export const toConfig = ({ id: _id, baseId: _base, position: _at, ...config }: Widget) => config

/** Ô mới, hoặc ô vừa đổi loại hay đổi bảng: phần không còn hợp thì chọn lại cột đầu tiên hợp. */
export function fitWidget(widget: WidgetConfig, fields: readonly Field[]): WidgetConfig {
  const { type, measure, by, dateField, filter } = widget
  const has = (list: readonly Field[], id: string | null | undefined) =>
    list.find((field) => field.id === id)?.id
  const groups = byFields(type, fields)
  const dates = dateFieldsOf(fields)
  return {
    ...widget,
    measure: type !== 'list' && measure && has(fields, measure.field) ? measure : null,
    by: has(groups, by) ?? groups[0]?.id ?? null,
    dateField: has(dates, dateField) ?? (type === 'time' ? (dates[0]?.id ?? null) : null),
    filter: {
      ...filter,
      conditions: filter.conditions.filter(({ field }) => has(fields, field)),
    },
  }
}

/** Tên gợi ý khi người dùng chưa tự đặt. */
export function widgetName(
  widget: WidgetConfig,
  table: { name: string; fields: readonly Field[] },
  t: Translate,
): string {
  const nameOf = (id: string | null | undefined) =>
    table.fields.find((field) => field.id === id)?.name ?? ''
  const { type, measure, by } = widget
  const what = measure
    ? `${t(`dash.fn.${measure.fn}` as MessageKey)} ${nameOf(measure.field).toLowerCase()}`
    : table.name
  if (type === 'bar' || type === 'list') return `${what}: ${nameOf(by).toLowerCase()}`.slice(0, 80)
  return what.slice(0, 80)
}
