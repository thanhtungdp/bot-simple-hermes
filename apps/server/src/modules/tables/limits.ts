import type { GroupLimits } from '@simple/contracts'
import { dataBaseGroups, dataFieldRules, dataTableRules, dataTables, type Tx } from '@simple/db'
import { and, eq, inArray, ne, notInArray } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import { findFields, findTables } from './tables.repo'

/** Thay mọi mức riêng của một nhóm trong bộ dữ liệu này. */
export async function saveLimits(
  tx: Tx,
  { baseId, groupId }: { baseId: string; groupId: string },
  { tables, fields }: GroupLimits,
) {
  const tableIds = new Set((await findTables(tx, [baseId])).map(({ id }) => id))
  const known = await findFields(tx, [...tableIds])
  const byId = new Map(known.map((field) => [field.id, field]))
  const levels = new Map(tables.map(({ tableId, level }) => [tableId, level]))
  const held = new Map(fields.map(({ fieldId, level }) => [fieldId, level]))
  if ([...levels.keys()].some((id) => !tableIds.has(id))) {
    throw new AppError('bad_request', 'Có bảng không nằm trong bộ dữ liệu này')
  }
  for (const [id, level] of held) {
    const field = byId.get(id)
    if (!field) throw new AppError('bad_request', 'Có cột không nằm trong bộ dữ liệu này')
    const primary = known.find(({ tableId }) => tableId === field.tableId)
    if (level === 'none' && field === primary) {
      throw new AppError('bad_request', `Không ẩn được cột ${field.name} vì đó là tên của dòng`)
    }
  }
  // Bảng và cột trong thùng rác giữ nguyên mức đã đặt, để khôi phục ra không bị lộ.
  await tx
    .delete(dataTableRules)
    .where(and(eq(dataTableRules.groupId, groupId), inArray(dataTableRules.tableId, [...tableIds])))
  await tx
    .delete(dataFieldRules)
    .where(
      and(eq(dataFieldRules.groupId, groupId), inArray(dataFieldRules.fieldId, [...byId.keys()])),
    )
  if (levels.size > 0) {
    await tx
      .insert(dataTableRules)
      .values([...levels].map(([tableId, level]) => ({ tableId, groupId, level })))
  }
  if (held.size > 0) {
    await tx
      .insert(dataFieldRules)
      .values([...held].map(([fieldId, level]) => ({ fieldId, groupId, level })))
  }
}

/** Bỏ phần được mở riêng của nhóm không còn vào bộ, để lần sau chia sẻ một bảng không mở lại bảng cũ. */
export async function dropStrayRules(tx: Tx, baseId: string) {
  const tables = tx
    .select({ id: dataTables.id })
    .from(dataTables)
    .where(eq(dataTables.baseId, baseId))
  const groups = tx
    .select({ id: dataBaseGroups.groupId })
    .from(dataBaseGroups)
    .where(eq(dataBaseGroups.baseId, baseId))
  await tx
    .delete(dataTableRules)
    .where(
      and(
        inArray(dataTableRules.tableId, tables),
        ne(dataTableRules.level, 'none'),
        notInArray(dataTableRules.groupId, groups),
      ),
    )
}
