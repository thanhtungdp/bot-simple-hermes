/** Đọc và viết giá trị ô, dùng chung cho máy chủ và web. Không cần zod để app tải nhẹ. */

import { MONEY_WORDS } from './currencies'

export * from './currencies'
export * from './locations'

export const FIELD_TYPES = [
  'text',
  'number',
  'money',
  'select',
  'person',
  'date',
  'link',
  'check',
  'phone',
  'location',
  'file',
  'image',
  'images',
  'auto',
  'formula',
] as const
export type FieldType = (typeof FIELD_TYPES)[number]

/** Các cột chứa file tải lên. `image` giữ đúng một ảnh, hai loại kia giữ nhiều. */
export const FILE_TYPES = ['file', 'image', 'images'] as const satisfies readonly FieldType[]
export type FileFieldType = (typeof FILE_TYPES)[number]
export const isFileType = (type: FieldType): type is FileFieldType =>
  (FILE_TYPES as readonly FieldType[]).includes(type)
export const MAX_CELL_FILES = 50
export const maxFilesOf = (type: FieldType) => (type === 'image' ? 1 : MAX_CELL_FILES)
/** Cột ảnh chỉ nhận ảnh mà trình duyệt hiện được. */
export const IMAGE_MIME = /^image\/(png|jpeg|gif|webp|avif|bmp)$/

/** Trong bộ lọc cột người: chính người đang xem, nên một cách xem dùng được cho cả đội. */
export const VIEWER = 'me'

export const VIEW_TYPES = ['grid', 'kanban', 'gallery', 'calendar', 'gantt', 'map'] as const
export type ViewType = (typeof VIEW_TYPES)[number]

/** Các loại ô trên trang tổng quan. */
export const WIDGET_TYPES = ['number', 'time', 'bar', 'list'] as const
export type WidgetType = (typeof WIDGET_TYPES)[number]
export const DATE_UNITS = ['day', 'week', 'month', 'year'] as const
export type DateUnit = (typeof DATE_UNITS)[number]
/** Kỳ đang xem trên trang tổng quan, luôn tính tới hôm nay. */
export const PERIODS = [
  'last30',
  'thisMonth',
  'lastMonth',
  'last90',
  'thisYear',
  'last12',
  'all',
] as const
export type Period = (typeof PERIODS)[number]

/**
 * Cột đưa được vào biểu mẫu công khai. Cột liên kết và cột người thì không, vì danh sách để chọn sẽ
 * lộ tên khách và nhân viên cho người ngoài.
 */
export const FORM_TYPES = ['text', 'phone', 'number', 'money', 'select', 'date', 'check'] as const
export type FormType = (typeof FORM_TYPES)[number]
export const fitsForm = (type: FieldType): type is FormType =>
  (FORM_TYPES as readonly FieldType[]).includes(type)

/** Các kiểu xem dựng quanh một cột: chia nhóm Kanban, xếp lên Lịch, ngày bắt đầu của Gantt, vị trí. */
export type BuiltView = Exclude<ViewType, 'grid' | 'gallery'>
export const GROUP_TYPES: Record<BuiltView, readonly FieldType[]> = {
  kanban: ['select', 'person'],
  calendar: ['date'],
  gantt: ['date'],
  map: ['location'],
}
export const isBuilt = (type: ViewType): type is BuiltView => type in GROUP_TYPES

/** Một ô nối được tới nhiều nhất chừng này dòng. */
export const MAX_LINKS = 500
export const MAX_CELL_LENGTH = 10_000
export const MAX_RECORDS_PER_CALL = 500
export const MAX_PAGE = 200
export const MAX_FIELDS = 200
export const MAX_CONDITIONS = 20
export const CHOICE_COLORS = [
  'gray',
  'blue',
  'green',
  'yellow',
  'red',
  'purple',
  'teal',
  'pink',
] as const
export type ChoiceColor = (typeof CHOICE_COLORS)[number]

/** Icon đặt được cho bộ dữ liệu và bảng. Hình nằm trong bộ icon của brand, cùng tên. */
export const LOOK_ICONS = [
  'table',
  'folder',
  'briefcase',
  'users',
  'user',
  'idCard',
  'hands',
  'building',
  'shop',
  'cart',
  'bag',
  'box',
  'garage',
  'truck',
  'bill',
  'wallet',
  'money',
  'chart',
  'factory',
  'tools',
  'layers',
  'scale',
  'leaf',
  'water',
  'sun',
  'bread',
  'chef',
  'recipe',
  'checklist',
  'calendar',
  'target',
  'flag',
  'megaphone',
  'phone',
  'mail',
  'map',
  'home',
  'health',
  'bulb',
  'rocket',
  'bolt',
  'medal',
  'gift',
  'star',
  'heart',
] as const
export type LookIcon = (typeof LOOK_ICONS)[number]

/** Cột do máy tự điền, không ai ghi vào được. */
export const COMPUTED_TYPES: readonly FieldType[] = ['auto', 'formula']
export const isComputed = (type: FieldType) => COMPUTED_TYPES.includes(type)
export const SENSITIVITIES = ['normal', 'internal', 'secret'] as const

/** Người đang xem không sửa được ô ở cột này, dù được sửa bảng. */
export const isFixed = ({ type, locked }: { type: FieldType; locked?: boolean }) =>
  locked === true || isComputed(type)

/** Kết quả của một công thức là một trong các loại này. */
export const FORMULA_RESULTS = ['number', 'money', 'text', 'date', 'check'] as const
export type FormulaResult = (typeof FORMULA_RESULTS)[number]
export type ShownType = Exclude<FieldType, 'formula'>
/** Loại để hiện, lọc và sắp xếp: cột công thức thì theo kết quả của nó. */
export const kindOf = (field: {
  type: FieldType
  formula?: { result: FormulaResult } | null
}): ShownType => (field.type === 'formula' ? (field.formula?.result ?? 'text') : field.type)
export const MAX_FORMULA = 2_000

/** Bỏ dấu và chữ hoa, để so tên cột, tên lựa chọn mà không phải gõ đúng từng dấu. */
export const foldText = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')

const UNITS: Record<string, number> = {
  ty: 1e9,
  trieu: 1e6,
  tr: 1e6,
  nghin: 1e3,
  ngan: 1e3,
  k: 1e3,
}

/** Đổi dấu phân cách về dạng số của máy: `1.250.000,5` và `1,250,000.5` là một. */
function plainNumber(text: string, whole: boolean): string {
  const lastDot = text.lastIndexOf('.')
  const lastComma = text.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) {
    return lastDot > lastComma
      ? text.replaceAll(',', '')
      : text.replaceAll('.', '').replace(',', '.')
  }
  if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) return text.replaceAll('.', '')
  if (/^-?\d{1,3}(,\d{3}){2,}$/.test(text)) return text.replaceAll(',', '')
  if (whole && /^-?\d{1,3},\d{3}$/.test(text)) return text.replace(',', '')
  return text.replace(',', '.')
}

/** `tr`, `trđ`, `k`, `$`… thành hệ số nhân. Không phải cách viết nào quen thuộc thì `undefined`. */
function scaleOf(tail: string): number | undefined {
  if (MONEY_WORDS.has(tail)) return 1
  const unit = Object.keys(UNITS)
    .filter((name) => tail.startsWith(name) && MONEY_WORDS.has(tail.slice(name.length)))
    .sort((a, b) => b.length - a.length)[0]
  return unit ? UNITS[unit] : undefined
}

/**
 * Hiểu cách viết thường ngày: `12.500.000`, `12,5 triệu`, `90k`, `1.200 đ`, `$1,250.50`, `CHF 12`.
 * Không đọc được thì `null`.
 */
export function parseNumber(text: string, whole = false): number | null {
  const compact = foldText(text).replace(/\s/g, '')
  const [, sign = '', head = '', late = '', body = '', tail = ''] =
    /^(-?)([^\d.,-]*)(-?)([\d.,]+)(\D*)$/.exec(compact) ?? []
  const scale = scaleOf(tail)
  if (!body || !scale || !MONEY_WORDS.has(head)) return null
  const value = Number(scale > 1 ? body.replace(',', '.') : plainNumber(body, whole))
  if (!Number.isFinite(value)) return null
  const signed = (sign || late ? -1 : 1) * value
  return scale > 1 ? Math.round(signed * scale) : signed
}

const pad = (value: number) => String(value).padStart(2, '0')

/** Nhận `2026-12-31`, `31/12/2026`, `31-12-26`. Trả về dạng ISO, ngày không có thật thì `null`. */
export function parseDate(text: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T ])/.exec(text.trim())
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(text.trim())
  if (!iso && !local) return null
  const [year, month, day] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [Number(local?.[3]), Number(local?.[2]), Number(local?.[1])]
  const full = year < 100 ? 2000 + year : year
  const date = new Date(Date.UTC(full, month - 1, day))
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || full < 1000) return null
  return `${full}-${pad(month)}-${pad(day)}`
}

export const parseCheck = (text: string) =>
  ['1', 'true', 'x', 'co', 'yes', 'y', 'v', '✓', '✔'].includes(foldText(text))

/** `2026-12-31` thành `31/12/2026`. */
export const formatDate = (iso: string) => iso.split('-').reverse().join('/')

export const formatNumber = (value: number, locale: 'vi' | 'en' = 'vi') =>
  value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 10 })

/** Cách viết số tự tăng. `start` là số của dòng đầu tiên từng có trong bảng. */
export interface AutoFormat {
  prefix: string
  digits: number
  start: number
}

/** Dòng tạo thứ 12 với `DH-` và 4 chữ số là `DH-0012`. */
export const autoText = ({ prefix, digits, start }: AutoFormat, seq: number) =>
  prefix + String(seq + start - 1).padStart(digits, '0')

/** Đọc ngược `dh-12` hoặc `12` ra thứ tự tạo của dòng. Không phải số của cột này thì `null`. */
export function readAuto({ prefix, start }: AutoFormat, text: string): number | null {
  const folded = foldText(text)
  const head = foldText(prefix)
  const [digits] =
    /^\d{1,15}$/.exec(folded.startsWith(head) ? folded.slice(head.length) : folded) ?? []
  return digits ? Number(digits) - start + 1 : null
}
