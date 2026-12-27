import type { Base, Look, Table } from '@simple/contracts'
import type { Tx } from '@simple/db'
import type { Principal } from '../../kernel/principal'
import { type BaseRow, levelIn, type Reach } from './access'
import { viewsFor } from './audience'
import { describeFormulas } from './formula/load'
import { countRows } from './store'
import { findTables, loadTable, publicField, readFields } from './tables.repo'
import { viewFor } from './view-config'

export async function describeBases(tx: Tx, bases: readonly (BaseRow & Reach)[]): Promise<Base[]> {
  const byId = new Map(bases.map((base) => [base.id, base]))
  const tables = (await findTables(tx, [...byId.keys()])).filter(({ id, baseId }) => {
    const base = byId.get(baseId)
    return base && levelIn(base, id) !== 'none'
  })
  const partial = new Set(bases.flatMap(({ id, partial: some }) => (some ? [id] : [])))
  const counts = await countRows(
    tx,
    tables.map(({ id }) => id),
    new Set(tables.flatMap(({ id, baseId }) => (partial.has(baseId) ? [id] : []))),
  )
  return bases.map(({ id, name, look, level, partial, narrowed }) => ({
    id,
    name,
    look: look as Look | null,
    level,
    partial: partial || narrowed,
    tables: tables
      .filter(({ baseId }) => baseId === id)
      .map((table) => ({
        id: table.id,
        baseId: id,
        name: table.name,
        look: table.look as Look | null,
        position: table.position,
        sensitivity: table.sensitivity,
        count: counts.get(table.id) ?? 0,
      })),
  }))
}

export async function describeTable(tx: Tx, principal: Principal, id: string): Promise<Table> {
  const table = await loadTable(tx, principal, id)
  const counts = await countRows(tx, [id], new Set(table.partial ? [id] : []))
  await describeFormulas(tx, readFields, table)
  return {
    id,
    baseId: table.baseId,
    name: table.name,
    look: table.look as Look | null,
    position: table.position,
    sensitivity: table.sensitivity,
    count: counts.get(id) ?? 0,
    level: table.level,
    partial: table.partial || table.all.length > table.fields.length,
    fields: table.fields.map(publicField),
    views: (await viewsFor(tx, principal, table)).map((view) => viewFor(table, view)),
  }
}
