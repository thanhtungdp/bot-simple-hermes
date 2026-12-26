import type { Base, Look, Table } from '@simple/contracts'
import type { Tx } from '@simple/db'
import type { Principal } from '../../kernel/principal'
import type { BaseRow } from './access'
import { describeFormulas } from './formula/load'
import { countRows } from './store'
import { findTables, findViews, loadTable, publicField, readFields } from './tables.repo'

export async function describeBases(
  tx: Tx,
  bases: readonly (BaseRow & { level: Base['level'] })[],
): Promise<Base[]> {
  const tables = await findTables(
    tx,
    bases.map(({ id }) => id),
  )
  const counts = await countRows(
    tx,
    tables.map(({ id }) => id),
  )
  return bases.map(({ id, name, look, level }) => ({
    id,
    name,
    look: look as Look | null,
    level,
    tables: tables
      .filter(({ baseId }) => baseId === id)
      .map((table) => ({
        id: table.id,
        baseId: id,
        name: table.name,
        look: table.look as Look | null,
        position: table.position,
        count: counts.get(table.id) ?? 0,
      })),
  }))
}

export async function describeTable(tx: Tx, principal: Principal, id: string): Promise<Table> {
  const table = await loadTable(tx, principal, id)
  const counts = await countRows(tx, [id])
  await describeFormulas(tx, readFields, table)
  return {
    id,
    baseId: table.baseId,
    name: table.name,
    look: table.look as Look | null,
    position: table.position,
    count: counts.get(id) ?? 0,
    level: table.level,
    fields: table.fields.map(publicField),
    views: await findViews(tx, id),
  }
}
