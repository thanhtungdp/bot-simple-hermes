import type { Currency, FormulaResult } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import { AppError } from '../../../kernel/errors'
import type { Principal } from '../../../kernel/principal'
import { levelIn, reachableBases } from '../access'
import { columnOf, type StoredField, storeOf } from '../columns'
import { type LoadedTable, readFields } from '../tables.repo'
import { displayValue, loadDirectory, type StoredValue } from '../values'
import { isVeiled, NO_VEIL } from '../veil'
import { type Compiled, FormulaError, type Node } from './ast'
import { checkFormula, scopeOf } from './load'
import { parseFormula } from './parse'

type Owner = Pick<LoadedTable, 'id' | 'fields'>

/** Chỉ đi được sang những bảng mà người viết công thức xem được. */
export async function scopeFor(tx: Tx, principal: Principal, table: Owner) {
  const bases = new Map((await reachableBases(tx, principal)).map((base) => [base.id, base]))
  const veil = [...bases.values()][0]?.veil ?? NO_VEIL
  const canUse = (field: Pick<StoredField, 'id' | 'tableId' | 'uses'>) => !isVeiled(veil, field)
  const { fields, routes } = await scopeOf(tx, readFields, table, ({ id, baseId }) => {
    const base = bases.get(baseId)
    return base !== undefined && levelIn(base, id) !== 'none'
  })
  const shown = routes.map((route) => ({ ...route, fields: route.fields.filter(canUse) }))
  return { scope: { fields, routes: shown }, canUse }
}

async function read(tx: Tx, principal: Principal, table: Owner, text: string, selfId?: string) {
  const { scope, canUse } = await scopeFor(tx, principal, table)
  const node = parseFormula(text, scope)
  return {
    node,
    compiled: await checkFormula(tx, readFields, table.fields, node, { selfId, canUse }),
  }
}

/** Đọc công thức để lưu. Sai thì báo lỗi bằng câu dễ hiểu. */
export async function readFormula(
  tx: Tx,
  principal: Principal,
  table: Owner,
  text: string,
  selfId?: string,
): Promise<Node> {
  try {
    return (await read(tx, principal, table, text, selfId)).node
  } catch (error) {
    if (error instanceof FormulaError) throw new AppError('bad_request', error.message)
    throw error
  }
}

const SAMPLES = 3

async function sampleRows(tx: Tx, { id, fields }: Owner, compiled: Compiled) {
  const [primary] = fields
  if (!primary) return []
  const directory = await loadDirectory(tx)
  const { rows } = await tx.execute<{ title: StoredValue; value: StoredValue }>(sql`
    select ${columnOf(primary, 't.')} as title, ${compiled.sql('t.')} as value
    from ${storeOf(id)} t where deleted_at is null order by seq limit ${SAMPLES}`)
  const isNumber = compiled.result === 'number' || compiled.result === 'money'
  return rows.map(({ title, value }) => ({
    title: displayValue(primary, title, directory),
    value: isNumber && value !== null ? finite(Number(value)) : value,
  }))
}
const finite = (value: number) => (Number.isFinite(value) ? value : null)

/** Thử công thức trên vài dòng đầu, để thấy kết quả trước khi lưu. */
export async function tryFormula(
  tx: Tx,
  principal: Principal,
  table: Owner,
  text: string,
  selfId?: string,
): Promise<{
  error: string | null
  result: FormulaResult | null
  currency: Currency | null
  samples: { title: string; value: StoredValue }[]
}> {
  try {
    const { compiled } = await read(tx, principal, table, text, selfId)
    return {
      error: null,
      result: compiled.result,
      currency: compiled.currency,
      samples: await sampleRows(tx, table, compiled),
    }
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error
    return { error: error.message, result: null, currency: null, samples: [] }
  }
}

/** Các cột đưa vào công thức được, để người viết chọn thay vì gõ. */
export async function formulaColumns(tx: Tx, principal: Principal, table: Owner, selfId?: string) {
  const { fields, routes } = (await scopeFor(tx, principal, table)).scope
  const usable = ({ id, type }: StoredField) =>
    id !== selfId && !['link', 'person', 'file', 'image', 'images'].includes(type)
  return [
    ...fields
      .filter(usable)
      .map((field) => ({ name: field.name, field, table: null, many: false })),
    ...routes.flatMap((route) =>
      route.fields.filter(usable).map((field) => ({
        name: `${route.name}.${field.name}`,
        field,
        table: route.name,
        many: route.path.dir === 'in',
      })),
    ),
  ].map(({ field, ...item }) => ({ ...item, type: field.type }))
}
