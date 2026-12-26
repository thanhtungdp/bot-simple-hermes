import type { FormulaColumn } from '@simple/contracts'
import type { Translate } from '@simple/i18n'

const isNumeric = ({ type }: FormulaColumn) => type === 'number' || type === 'money'

/** Đang đứng trong một dấu ngoặc chưa đóng, không tính ngoặc nằm trong tên cột hay trong chữ. */
export function isInside(before: string): boolean {
  const bare = before.replaceAll(/\{[^}]*\}|"[^"]*"/g, '')
  return (
    [...bare].reduce((depth, char) => depth + (char === '(' ? 1 : char === ')' ? -1 : 0), 0) > 0
  )
}

/** Cột của bảng có nhiều dòng thì chèn sẵn phép cộng hoặc phép đếm, để bấm một cái là đúng. */
export function refOf(column: FormulaColumn, before: string): string {
  const ref = `{${column.name}}`
  if (!column.many || isInside(before)) return ref
  if (isNumeric(column)) return `SUM(${ref})`
  return `COUNT({${column.table}})`
}

/** Chèn vào chỗ con trỏ, tự thêm khoảng trắng nếu đang dính vào chữ trước. */
export function insertAt(
  text: string,
  start: number,
  end: number,
  make: (before: string) => string,
): { text: string; at: number } {
  const before = text.slice(0, start)
  const piece = `${/[^\s(]$/.test(before) ? ' ' : ''}${make(before)}`
  return { text: before + piece + text.slice(end), at: start + piece.length }
}

export interface Recipe {
  label: string
  formula: string
}

/** Các công thức hay dùng, điền sẵn bằng cột thật của bảng. */
export function recipesFor(columns: readonly FormulaColumn[], t: Translate): Recipe[] {
  const recipes: Recipe[] = []
  const single = columns.filter(({ many }) => !many)
  const quantity = single.find(({ type, table }) => type === 'number' && !table)
  const price =
    single.find(({ type, table }) => type === 'money' && !table) ??
    single.find(({ type }) => type === 'money')
  if (quantity && price) {
    recipes.push({
      label: t('data.recipe.product'),
      formula: `{${quantity.name}} * {${price.name}}`,
    })
  }
  const tables = new Set<string>()
  for (const column of columns) {
    const { table, many, type, name } = column
    if (!many || !table || tables.has(table)) continue
    const money = columns.find((item) => item.table === table && item.type === 'money')
    if (money && type !== 'money') continue
    tables.add(table)
    recipes.push(
      isNumeric(column)
        ? {
            label: t('data.recipe.sum', { column: name.slice(table.length + 1), table }),
            formula: `SUM({${name}})`,
          }
        : { label: t('data.recipe.count', { table }), formula: `COUNT({${table}})` },
    )
  }
  const day = single.find(({ type, table }) => type === 'date' && !table)
  if (day) recipes.push({ label: t('data.recipe.days'), formula: `{${day.name}} - TODAY()` })
  return recipes.slice(0, 4)
}
