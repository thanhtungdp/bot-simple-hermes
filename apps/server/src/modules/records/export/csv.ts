import type { Cell, Column } from './xlsx'

/** Chữ bắt đầu bằng các dấu này bị Excel chạy như công thức. Số điện thoại `+84…` thì không sao. */
const FORMULA = /^[=@\t\r]|^[+-](?![\d\s().-]*$)/

const clip = (value: Cell | undefined): string => {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'string') return String(value)
  const safe = FORMULA.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}
const line = (cells: readonly (Cell | undefined)[]) => `${cells.map(clip).join(',')}\r\n`

/** CSV có dấu BOM ở đầu để Excel đọc đúng tiếng Việt. */
export async function* csv(
  columns: readonly Column[],
  rows: AsyncIterable<readonly (readonly Cell[])[]>,
): AsyncGenerator<string> {
  yield `\uFEFF${line(columns.map(({ name }) => name))}`
  for await (const batch of rows) yield batch.map(line).join('')
}
