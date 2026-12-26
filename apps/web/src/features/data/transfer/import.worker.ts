import type { SheetCell } from '@simple/chat-core'
import readXlsxFile from 'read-excel-file/web-worker'
import { decodeText, parseCsv } from '../../files/csv'

export interface ImportSheet {
  name: string
  rows: SheetCell[][]
  /** File còn dài hơn, phần sau bị bỏ. */
  cut: boolean
}
export type ImportReply = { sheets: ImportSheet[] } | { error: string }

const MAX_ROWS = 200_000
const MAX_COLUMNS = 200

/** Ngày trong Excel không có múi giờ, thư viện trả về theo UTC. */
const cellOf = (cell: unknown): SheetCell => {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10)
  if (typeof cell === 'number' || typeof cell === 'boolean') return cell
  return cell === null || cell === undefined ? null : String(cell)
}
const sheetOf = (name: string, rows: readonly (readonly unknown[])[]): ImportSheet => ({
  name,
  rows: rows.slice(0, MAX_ROWS + 1).map((row) => row.slice(0, MAX_COLUMNS).map(cellOf)),
  cut: rows.length > MAX_ROWS + 1,
})

async function read(file: File): Promise<ImportSheet[]> {
  const bytes = await file.arrayBuffer()
  // File .xlsx là một file zip, luôn mở đầu bằng hai chữ PK dù tên file ghi gì.
  const head = new Uint8Array(bytes.slice(0, 2))
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const sheets = await readXlsxFile(new Blob([bytes]))
    return sheets.map(({ sheet, data }) => sheetOf(sheet, data))
  }
  if (head[0] === 0xd0 && head[1] === 0xcf) throw new Error('old-excel')
  return [sheetOf('', parseCsv(decodeText(bytes), MAX_ROWS + 2))]
}

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    self.postMessage({ sheets: await read(data) } satisfies ImportReply)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    self.postMessage({ error: message } satisfies ImportReply)
  }
}
