import type { StoredField } from '../columns'
import { compile } from './compile'

const UNKNOWN = { text: '', result: 'text' as const, tables: [], error: null, lookup: true }

/** Tên của dòng đầu tiên được nối, tính như một cột công thức để xếp và gom theo cột liên kết. */
export function linkTitle(link: StoredField, primary: StoredField | undefined): StoredField {
  if (!primary) return { ...link, type: 'formula', formula: UNKNOWN }
  const known = new Map([link, primary].map((field) => [field.id, field]))
  const node = {
    k: 'look' as const,
    path: { link: link.id, dir: 'out' as const },
    field: primary.id,
  }
  const compiled = compile(node, (id) => known.get(id))
  return {
    ...link,
    type: 'formula',
    node,
    compiled,
    formula: { ...UNKNOWN, result: compiled.result, tables: compiled.tables },
  }
}
