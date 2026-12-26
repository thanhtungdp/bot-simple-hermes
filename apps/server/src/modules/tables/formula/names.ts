import { foldText } from '@simple/contracts'
import type { StoredField } from '../columns'
import { FormulaError, type Path } from './ast'

/** Một đường đi sang bảng khác, kèm các cột của bảng đó. */
export interface Route {
  path: Path
  /** Tên viết trong công thức: tên cột liên kết, hoặc tên bảng đang trỏ tới bảng này. */
  name: string
  tableId: string
  fields: readonly StoredField[]
}

export interface Scope {
  fields: readonly StoredField[]
  routes: readonly Route[]
}

export type Named = { own: StoredField } | { route: Route; field: StoredField | null }

const same = (a: string, b: string) => a === b || foldText(a) === foldText(b)
const find = <T extends { name: string }>(items: readonly T[], name: string) =>
  items.find((item) => item.name === name) ?? items.find((item) => same(item.name, name))

/** Tra `Số lượng`, `Đơn hàng.Giá trị` hoặc `Đơn hàng`. Tên có dấu chấm vẫn hiểu đúng. */
export function lookUp({ fields, routes }: Scope, name: string): Named {
  const own = find(fields, name)
  const route = find(routes, name)
  if (own && !(own.type === 'link' && route)) return { own }
  if (route) return { route, field: null }
  for (let dot = name.indexOf('.'); dot > 0; dot = name.indexOf('.', dot + 1)) {
    const to = find(routes, name.slice(0, dot).trim())
    if (!to) continue
    const wanted = name.slice(dot + 1).trim()
    const field = find(to.fields, wanted)
    if (field) return { route: to, field }
    const names = to.fields.map((item) => item.name).join(', ')
    throw new FormulaError(`${to.name} không có cột "${wanted}". Đang có: ${names}`)
  }
  const names = [...fields, ...routes].map((item) => item.name)
  throw new FormulaError(`Không có cột "${name}". Đang có: ${[...new Set(names)].join(', ')}`)
}
