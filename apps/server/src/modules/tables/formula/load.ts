import { dataFields, dataTables, type Tx } from '@simple/db'
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { remembered } from '../../../platform/structure'
import type { StoredField } from '../columns'
import { type Compiled, FormulaError, fieldsIn, type Node } from './ast'
import { compile } from './compile'
import type { Route, Scope } from './names'
import { printFormula } from './print'

/** Tra cột theo mã cột hoặc theo bảng, chưa kèm công thức đã dịch. */
export type ReadFields = (
  tx: Tx,
  where: { ids: readonly string[] } | { tableIds: readonly string[] },
) => Promise<StoredField[]>

/** Công thức gọi công thức khác, đi quá chừng này lớp thì quá chậm để dùng. */
const MAX_ROUNDS = 8

/** Lấy thêm mọi cột mà các công thức nhắc tới, kể cả qua công thức khác. */
async function closureOf(
  tx: Tx,
  read: ReadFields,
  fields: readonly StoredField[],
  roots: readonly Node[],
) {
  const known = new Map(fields.map((field) => [field.id, field]))
  const asked = new Set(known.keys())
  let nodes = [...roots]
  for (let round = 0; round < MAX_ROUNDS && nodes.length > 0; round += 1) {
    const missing = [...new Set(nodes.flatMap(fieldsIn))].filter((id) => !asked.has(id))
    for (const id of missing) asked.add(id)
    const found = missing.length > 0 ? await read(tx, { ids: missing }) : []
    for (const field of found) known.set(field.id, field)
    nodes = found.flatMap(({ node }) => node ?? [])
  }
  return known
}

/** Mọi cột mà các công thức này đụng tới, đi qua cả công thức khác. */
function usedBy(known: ReadonlyMap<string, StoredField>, node: Node) {
  const used = new Map<string, StoredField>()
  const visit = (id: string) => {
    const field = known.get(id)
    if (!field || used.has(id)) return
    used.set(id, field)
    if (field.node) fieldsIn(field.node).forEach(visit)
  }
  fieldsIn(node).forEach(visit)
  return [...used.values()].map(({ id, tableId }) => ({ id, tableId }))
}

function compileWith(known: ReadonlyMap<string, StoredField>) {
  const running = new Set<string>()
  const resolve = (id: string): StoredField | undefined => {
    const field = known.get(id)
    if (field?.node && !field.compiled && !field.problem) translate(field)
    return field
  }
  const translate = (field: StoredField) => {
    if (running.has(field.id)) throw new FormulaError('Công thức đi vòng tròn về chính nó')
    running.add(field.id)
    try {
      field.compiled = compile(field.node as Node, resolve)
    } catch (error) {
      if (!(error instanceof FormulaError)) throw error
      field.problem = error.message
    } finally {
      running.delete(field.id)
    }
  }
  return { resolve, translate }
}

/** Dịch sẵn các cột công thức để câu truy vấn dùng như cột thường. */
export async function attachFormulas(tx: Tx, read: ReadFields, fields: StoredField[]) {
  const roots = fields.flatMap(({ node }) => node ?? [])
  if (roots.length === 0) return fields
  const known = await closureOf(tx, read, fields, roots)
  const { resolve } = compileWith(known)
  for (const field of fields) {
    if (!field.node) continue
    resolve(field.id)
    field.uses = usedBy(known, field.node)
    // Người dùng chọn đơn vị thì theo họ, ví dụ khi đã nhân với tỉ giá.
    field.currency =
      field.compiled?.result === 'money' ? (field.currency ?? field.compiled.currency) : null
    field.formula = {
      text: '',
      result: field.compiled?.result ?? 'text',
      tables: field.compiled?.tables ?? [],
      error: field.problem ?? null,
      lookup: field.node.k === 'look',
    }
  }
  return fields
}

type Used = Pick<StoredField, 'id' | 'tableId'>
interface Checking {
  /** Cột đang sửa, để không cho đi vòng tròn. */
  selfId?: string | undefined
  canUse?: (field: Used) => boolean
}

/** Kiểm tra một công thức sắp lưu. */
export async function checkFormula(
  tx: Tx,
  read: ReadFields,
  fields: readonly StoredField[],
  node: Node,
  { selfId, canUse = () => true }: Checking = {},
): Promise<Compiled> {
  const known = await closureOf(tx, read, fields, [node])
  const seen = new Set<string>()
  const visit = (id: string) => {
    if (id === selfId) throw new FormulaError('Công thức đi vòng tròn về chính nó')
    if (seen.has(id)) return
    seen.add(id)
    const next = known.get(id)?.node
    if (next) fieldsIn(next).forEach(visit)
  }
  fieldsIn(node).forEach(visit)
  if (!usedBy(known, node).every(canUse)) {
    throw new FormulaError('Công thức dùng một cột bạn không được xem')
  }
  return compile(node, compileWith(known).resolve)
}

/** Các bảng đi tới được từ bảng này, theo cả hai chiều liên kết. */
export async function scopeOf(
  tx: Tx,
  read: ReadFields,
  table: { id: string; fields: readonly StoredField[] },
  canSee: (table: { id: string; baseId: string }) => boolean = () => true,
): Promise<Scope> {
  const { fields } = table
  const incoming = await tx
    .select({ id: dataFields.id, name: dataFields.name, tableId: dataFields.tableId })
    .from(dataFields)
    .where(
      and(isNull(dataFields.deletedAt), sql`${dataFields.options}->>'linkTableId' = ${table.id}`),
    )
    .orderBy(asc(dataFields.id))
  const outgoing = fields.filter(({ type, linkTableId }) => type === 'link' && linkTableId)
  const ids = [
    ...outgoing.map(({ linkTableId }) => linkTableId ?? ''),
    ...incoming.map(({ tableId }) => tableId),
  ]
  if (ids.length === 0) return { fields, routes: [] }
  const rows = await tx
    .select({ id: dataTables.id, name: dataTables.name, baseId: dataTables.baseId })
    .from(dataTables)
    .where(and(inArray(dataTables.id, [...new Set(ids)]), isNull(dataTables.deletedAt)))
    .orderBy(asc(dataTables.id))
  const tables = new Map(rows.filter(canSee).map((row) => [row.id, row]))
  const theirs = await read(tx, { tableIds: [...tables.keys()] })
  const fieldsFor = (tableId: string) => theirs.filter((field) => field.tableId === tableId)

  const routes: Route[] = outgoing.flatMap(({ id, name, linkTableId }) =>
    linkTableId && tables.has(linkTableId)
      ? {
          path: { link: id, dir: 'out' as const },
          name,
          tableId: linkTableId,
          fields: fieldsFor(linkTableId),
        }
      : [],
  )
  const shown = incoming.flatMap((link) => {
    const from = tables.get(link.tableId)
    return from ? { link, from } : []
  })
  for (const { link, from } of shown) {
    const clash =
      shown.filter((item) => item.from.name === from.name).length > 1 ||
      fields.some(({ name }) => name === from.name)
    routes.push({
      path: { link: link.id, dir: 'in' },
      name: clash ? `${from.name} (${link.name})` : from.name,
      tableId: from.id,
      fields: fieldsFor(from.id),
    })
  }
  return { fields, routes }
}

/** Điền chữ của công thức, viết bằng tên cột hiện giờ. */
export async function describeFormulas(
  tx: Tx,
  read: ReadFields,
  table: { id: string; fields: readonly StoredField[] },
) {
  if (!table.fields.some(({ node }) => node)) return
  // Người bị che cột thì có ít cột hơn, nên không dùng chung với người khác.
  const key = `formulas ${table.id} ${table.fields.map(({ id }) => id)}`
  const texts = await remembered(tx, key, async () => {
    const scope = await scopeOf(tx, read, table)
    return new Map(
      table.fields.flatMap(({ id, node }) => (node ? [[id, printFormula(node, scope)]] : [])),
    )
  })
  for (const field of table.fields) {
    if (field.formula) field.formula.text = texts.get(field.id) ?? ''
  }
}

export const readFieldRows =
  (toField: (row: typeof dataFields.$inferSelect) => StoredField): ReadFields =>
  async (tx, where) => {
    const wanted =
      'ids' in where
        ? inArray(dataFields.id, [...where.ids])
        : inArray(dataFields.tableId, [...where.tableIds])
    const empty = 'ids' in where ? where.ids.length === 0 : where.tableIds.length === 0
    if (empty) return []
    const rows = await tx
      .select({ field: dataFields })
      .from(dataFields)
      .innerJoin(dataTables, eq(dataTables.id, dataFields.tableId))
      .where(and(wanted, isNull(dataFields.deletedAt), isNull(dataTables.deletedAt)))
      .orderBy(asc(dataFields.position), asc(dataFields.id))
    return rows.map(({ field }) => toField(field))
  }
