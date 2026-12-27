/** Đơn vị tiền tệ của cột tiền: mã ISO 4217, ký hiệu và số chữ số lẻ thường viết. Không cần zod. */

const TABLE = {
  VND: ['₫', 0],
  USD: ['$', 2],
  EUR: ['€', 2],
  GBP: ['£', 2],
  JPY: ['¥', 0],
  CNY: ['CN¥', 2],
  KRW: ['₩', 0],
  TWD: ['NT$', 0],
  HKD: ['HK$', 2],
  SGD: ['S$', 2],
  THB: ['฿', 2],
  MYR: ['RM', 2],
  IDR: ['Rp', 0],
  PHP: ['₱', 2],
  KHR: ['៛', 0],
  LAK: ['₭', 0],
  MMK: ['Ks', 0],
  INR: ['₹', 2],
  PKR: ['Rs', 0],
  BDT: ['৳', 2],
  LKR: ['LKR', 2],
  NPR: ['NPR', 2],
  AUD: ['A$', 2],
  NZD: ['NZ$', 2],
  CAD: ['CA$', 2],
  CHF: ['CHF', 2],
  SEK: ['SEK', 2],
  NOK: ['NOK', 2],
  DKK: ['DKK', 2],
  ISK: ['ISK', 0],
  PLN: ['zł', 2],
  CZK: ['Kč', 2],
  HUF: ['Ft', 0],
  RON: ['RON', 2],
  BGN: ['BGN', 2],
  UAH: ['₴', 2],
  RUB: ['₽', 2],
  TRY: ['₺', 2],
  GEL: ['₾', 2],
  KZT: ['₸', 2],
  UZS: ['UZS', 0],
  ILS: ['₪', 2],
  AED: ['AED', 2],
  SAR: ['SAR', 2],
  QAR: ['QAR', 2],
  KWD: ['KWD', 3],
  BHD: ['BHD', 3],
  OMR: ['OMR', 3],
  JOD: ['JOD', 3],
  EGP: ['E£', 2],
  MAD: ['MAD', 2],
  NGN: ['₦', 2],
  GHS: ['GH₵', 2],
  KES: ['KSh', 2],
  TZS: ['TSh', 0],
  UGX: ['USh', 0],
  ZAR: ['R', 2],
  MXN: ['MX$', 2],
  BRL: ['R$', 2],
  ARS: ['ARS', 2],
  CLP: ['CLP', 0],
  COP: ['COP', 0],
  PEN: ['S/', 2],
} as const satisfies Record<string, readonly [string, number]>

export type Currency = keyof typeof TABLE
export const CURRENCIES = Object.keys(TABLE) as [Currency, ...Currency[]]
/** Cột tiền có từ trước khi chọn được đơn vị đều là tiền Việt. */
export const DEFAULT_CURRENCY: Currency = 'VND'

const isCurrency = (code: string): code is Currency => Object.hasOwn(TABLE, code)
export const symbolOf = (currency: string) => (isCurrency(currency) ? TABLE[currency][0] : currency)
export const decimalsOf = (currency: string) => (isCurrency(currency) ? TABLE[currency][1] : 2)

/** Đơn vị hay dùng theo ngôn ngữ, để người tạo cột đầu tiên thường không phải chọn. */
export const currencyFor = (locale: 'vi' | 'en'): Currency => (locale === 'vi' ? 'VND' : 'USD')

/** Giá lẻ như 0,0035 $ vẫn hiện đủ, còn số thường thì theo đúng số chữ số lẻ của đơn vị. */
const MAX_DECIMALS = 4
const formats = new Map<string, Intl.NumberFormat>()
function formatOf(locale: 'vi' | 'en', least: number) {
  const key = `${locale}${least}`
  const known = formats.get(key)
  if (known) return known
  const made = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: least,
    maximumFractionDigits: MAX_DECIMALS,
  })
  formats.set(key, made)
  return made
}

/** Đặt ký hiệu vào chỗ quen mắt: `1.250 ₫` trong tiếng Việt, `$1,250` và `CHF 1,250` trong tiếng Anh. */
export function withSymbol(text: string, currency: string | null, locale: 'vi' | 'en'): string {
  if (!currency) return text
  const symbol = symbolOf(currency)
  if (locale === 'vi') return `${text} ${symbol}`
  const [sign, body] = text.startsWith('-') ? ['-', text.slice(1)] : ['', text]
  return `${sign}${symbol}${/[a-z]$/i.test(symbol) ? ' ' : ''}${body}`
}

/**
 * Số tiền kèm đơn vị. `currency` trống nghĩa là không rõ đơn vị, như công thức trộn hai loại tiền,
 * lúc đó chỉ hiện số. Máy chủ bản cũ không gửi đơn vị thì coi là tiền Việt.
 */
export function formatMoney(
  value: number,
  currency: string | null | undefined = DEFAULT_CURRENCY,
  locale: 'vi' | 'en' = 'vi',
): string {
  const least = currency ? decimalsOf(currency) : 0
  return withSymbol(formatOf(locale, least).format(value), currency, locale)
}

/** Mọi cách viết đơn vị mà ô số bỏ qua khi đọc, ở dạng đã bỏ dấu và viết thường. */
const fold = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
export const MONEY_WORDS: ReadonlySet<string> = new Set([
  '',
  'd',
  'dong',
  '¥',
  'us$',
  'kr',
  ...CURRENCIES.flatMap((code) => [fold(code), fold(symbolOf(code))]),
])
const SYMBOLS: [string, Currency][] = CURRENCIES.map((code) => [symbolOf(code), code])

/** Đoán đơn vị từ các ô dán vào hay nhập từ Excel. Không thấy ký hiệu nào thì trống. */
export function guessCurrency(values: readonly string[]): Currency | undefined {
  for (const value of values) {
    const mark = value.replace(/[\d\s.,()+-]/g, '')
    if (!mark) continue
    if (/^(đ|₫|vnđ)$/i.test(mark)) return 'VND'
    const upper = mark.toUpperCase()
    if (isCurrency(upper)) return upper
    const known = SYMBOLS.find(([symbol]) => symbol === mark)
    if (known) return known[1]
  }
  return undefined
}
