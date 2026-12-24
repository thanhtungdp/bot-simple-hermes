import readXlsxFile from 'read-excel-file/web-worker'
import { parseCsv } from './csv'

export interface SheetTable {
  name: string
  rows: string[][]
  /** Cột toàn số thì canh phải. */
  numeric: boolean[]
  cut: boolean
}
export interface SheetRequest {
  url: string
  csv: boolean
  locale: string
}
export type SheetReply = { sheets: SheetTable[] } | { error: string }

const MAX_ROWS = 50_000
const MAX_COLUMNS = 200
const SAMPLE = 200

type Cell = string | number | boolean | Date | null | undefined

function createFormatter(locale: string) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 10 })
  // Ngày trong Excel không có múi giờ, thư viện trả về theo UTC.
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'UTC' })
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  return (cell: Cell): string => {
    if (cell === null || cell === undefined) return ''
    if (typeof cell === 'number') return number.format(cell)
    if (cell instanceof Date) return (cell.getTime() % 86_400_000 ? time : date).format(cell)
    return String(cell)
  }
}

const NUMBER = /^-?[\d.,\s]+%?$/

function toTable(name: string, source: Cell[][], format: (cell: Cell) => string): SheetTable {
  const rows = source.slice(0, MAX_ROWS).map((row) => row.slice(0, MAX_COLUMNS).map(format))
  const columns = rows.reduce((most, row) => Math.max(most, row.length), 0)
  const sample = rows.slice(1, SAMPLE)
  const numeric = Array.from({ length: columns }, (_, column) => {
    const filled = sample.flatMap((row) => row[column] || [])
    return filled.length > 0 && filled.every((text) => NUMBER.test(text))
  })
  const cut = source.length > MAX_ROWS || source.some((row) => row.length > MAX_COLUMNS)
  return { name, rows, numeric, cut }
}

function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1258').decode(bytes)
  }
}

async function read({ url, csv, locale }: SheetRequest): Promise<SheetTable[]> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const format = createFormatter(locale)
  if (csv) {
    const rows = parseCsv(decode(await response.arrayBuffer()), MAX_ROWS + 1)
    return [toTable('', rows, format)]
  }
  const sheets = await readXlsxFile(await response.blob())
  return sheets.map(({ sheet, data }) => toTable(sheet, data as Cell[][], format))
}

self.onmessage = async ({ data }: MessageEvent<SheetRequest>) => {
  try {
    self.postMessage({ sheets: await read(data) } satisfies SheetReply)
  } catch (error) {
    self.postMessage({ error: String(error) } satisfies SheetReply)
  }
}
