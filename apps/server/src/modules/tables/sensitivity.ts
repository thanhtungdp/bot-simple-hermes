import type { Sensitivity } from '@simple/contracts'
import { dataFields, dataTables, type Tx } from '@simple/db'
import { and, eq, inArray, notInArray } from 'drizzle-orm'
import { NO_VEIL, type Veil } from './veil'

export type Label = Exclude<Sensitivity, 'normal'>

/** Che mọi bảng và cột mang một trong các nhãn này, trừ ở những bộ được cấp riêng. */
export async function labelVeil(
  tx: Tx,
  labels: readonly Label[],
  exceptBases: readonly string[] = [],
): Promise<Veil> {
  const wanted = [...labels]
  const inside =
    exceptBases.length > 0 ? notInArray(dataTables.baseId, [...exceptBases]) : undefined
  const tables = await tx
    .select({ id: dataTables.id, baseId: dataTables.baseId })
    .from(dataTables)
    .where(and(inArray(dataTables.sensitivity, wanted), inside))
  const fields = await tx
    .select({ id: dataFields.id, baseId: dataTables.baseId })
    .from(dataFields)
    .innerJoin(dataTables, eq(dataTables.id, dataFields.tableId))
    .where(and(inArray(dataFields.sensitivity, wanted), inside))
  return {
    ...NO_VEIL,
    tables: new Map(tables.map(({ id }) => [id, 'none'])),
    fields: new Map(fields.map(({ id }) => [id, 'none'])),
    bases: new Set([...tables, ...fields].map(({ baseId }) => baseId)),
  }
}

/** Phần gắn nhãn Mật mà bot không được đọc. */
export const secretVeil = (tx: Tx, exceptBases: readonly string[] = []) =>
  labelVeil(tx, ['secret'], exceptBases)
