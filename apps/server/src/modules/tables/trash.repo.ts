import type { TrashItem } from '@simple/contracts'
import {
  conversations,
  type Db,
  dataBases,
  dataChanges,
  dataFields,
  dataLinks,
  dataTables,
  type Tx,
} from '@simple/db'
import { and, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { levelIn, reachableBases } from './access'
import { columnOf, storeOf } from './columns'
import { dropColumn, dropStore } from './store'
import { findFields, findTables } from './tables.repo'

export const TRASH_DAYS = 30
const DAY = 86_400_000
const LIMIT = 200
const PURGE_BATCH = 5_000

/** Những thứ đã xóa trong các bộ dữ liệu mà người này được sửa, mới xóa trước. */
export async function findTrash(tx: Tx, principal: Principal): Promise<TrashItem[]> {
  const items: TrashItem[] = []
  const bases = (await reachableBases(tx, principal)).filter(({ level }) => level === 'edit')
  const nameOfBase = new Map(bases.map(({ id, name }) => [id, name]))
  const byId = new Map(bases.map((base) => [base.id, base]))
  const canEdit = ({ id, baseId }: { id: string; baseId: string }) => {
    const base = byId.get(baseId)
    return base !== undefined && levelIn(base, id) === 'edit'
  }
  const baseIds = [...nameOfBase.keys()]

  if (principal.userId && principal.permissions.has('data.build')) {
    const manager = principal.permissions.has('users.manage')
    const gone = await tx
      .select()
      .from(dataBases)
      .where(
        and(
          isNotNull(dataBases.deletedAt),
          manager ? undefined : eq(dataBases.createdBy, principal.userId),
        ),
      )
    for (const { id, name, deletedAt } of gone) {
      if (!deletedAt) continue
      items.push({
        kind: 'base',
        id,
        tableId: null,
        name,
        place: '',
        deletedAt: deletedAt.toISOString(),
      })
    }
  }
  if (baseIds.length === 0) return items

  const goneTables = (
    await tx
      .select()
      .from(dataTables)
      .where(and(inArray(dataTables.baseId, baseIds), isNotNull(dataTables.deletedAt)))
  ).filter(canEdit)
  for (const { id, name, baseId, deletedAt } of goneTables) {
    if (!deletedAt) continue
    const place = nameOfBase.get(baseId) ?? ''
    items.push({ kind: 'table', id, tableId: id, name, place, deletedAt: deletedAt.toISOString() })
  }

  const tables = (await findTables(tx, baseIds)).filter(canEdit)
  const nameOfTable = new Map(tables.map(({ id, name }) => [id, name]))
  const goneFields = await tx
    .select()
    .from(dataFields)
    .where(
      and(inArray(dataFields.tableId, [...nameOfTable.keys()]), isNotNull(dataFields.deletedAt)),
    )
  for (const { id, name, tableId, deletedAt } of goneFields) {
    if (!deletedAt || bases[0]?.veil.fields.get(id) === 'none') continue
    const place = nameOfTable.get(tableId) ?? ''
    items.push({ kind: 'field', id, tableId, name, place, deletedAt: deletedAt.toISOString() })
  }

  const fields = await findFields(tx, [...nameOfTable.keys()])
  const parts = tables.flatMap(({ id }) => {
    const primary = fields.find(({ tableId }) => tableId === id)
    if (!primary) return []
    return [
      sql`(select id, ${id}::text as table_id, left(${columnOf(primary)}::text, 200) collate "C" as name,
        deleted_at from ${storeOf(id)}
        where deleted_at is not null order by deleted_at desc limit ${LIMIT})`,
    ]
  })
  if (parts.length > 0) {
    const { rows } = await tx.execute<{
      id: string
      table_id: string
      name: string | null
      deleted_at: string
    }>(sql`${sql.join(parts, sql` union all `)} order by deleted_at desc limit ${LIMIT}`)
    for (const row of rows) {
      items.push({
        kind: 'record',
        id: row.id,
        tableId: row.table_id,
        name: row.name ?? '',
        place: nameOfTable.get(row.table_id) ?? '',
        deletedAt: new Date(row.deleted_at).toISOString(),
      })
    }
  }
  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)).slice(0, LIMIT)
}

async function purgeTable(db: Db, tableId: string) {
  await db.transaction(async (tx) => {
    await dropStore(tx, tableId)
    await tx
      .delete(dataLinks)
      .where(
        inArray(
          dataLinks.fieldId,
          tx
            .select({ id: dataFields.id })
            .from(dataFields)
            .where(sql`${dataFields.options}->>'linkTableId' = ${tableId}`),
        ),
      )
    await tx.delete(dataTables).where(eq(dataTables.id, tableId))
  })
}

async function purgeRecords(db: Db, tableId: string, before: Date) {
  while (true) {
    const count = await db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ id: string }>(sql`
        delete from ${storeOf(tableId)} where id in (
          select id from ${storeOf(tableId)}
          where deleted_at < ${before.toISOString()} limit ${PURGE_BATCH}) returning id`)
      const ids = rows.map(({ id }) => id)
      if (ids.length === 0) return 0
      const gone = sql`any(${sql.param(ids)}::uuid[])`
      await tx.delete(dataLinks).where(sql`${dataLinks.toId} = ${gone}`)
      await tx
        .delete(dataLinks)
        .where(
          and(
            inArray(
              dataLinks.fieldId,
              tx
                .select({ id: dataFields.id })
                .from(dataFields)
                .where(eq(dataFields.tableId, tableId)),
            ),
            sql`${dataLinks.fromId} = ${gone}`,
          ),
        )
      await tx.delete(dataChanges).where(sql`${dataChanges.recordId} = ${gone}`)
      // Phần bình luận mất chủ, việc nền của bình luận sẽ xóa cùng file đính kèm.
      await tx
        .update(conversations)
        .set({ tableId: null })
        .where(sql`${conversations.recordId} = ${gone}`)
      return ids.length
    })
    if (count < PURGE_BATCH) return
  }
}

/** Xóa hẳn những thứ nằm trong thùng rác quá hạn. */
export function createPurger({ db }: Pick<Services, 'db'>, log: Logger) {
  return async (before = new Date(Date.now() - TRASH_DAYS * DAY)) => {
    const goneBases = await db
      .select({ id: dataBases.id })
      .from(dataBases)
      .where(lt(dataBases.deletedAt, before))
    const baseIds = goneBases.map(({ id }) => id)
    const goneTables = await db
      .select({ id: dataTables.id })
      .from(dataTables)
      .where(or(lt(dataTables.deletedAt, before), inArray(dataTables.baseId, baseIds)))
    for (const { id } of goneTables) await purgeTable(db, id)
    if (baseIds.length > 0) await db.delete(dataBases).where(inArray(dataBases.id, baseIds))

    const goneFields = await db.select().from(dataFields).where(lt(dataFields.deletedAt, before))
    for (const { id, tableId, column } of goneFields) {
      await db.transaction(async (tx) => {
        if (column) await dropColumn(tx, tableId, column)
        await tx.delete(dataFields).where(eq(dataFields.id, id))
      })
    }
    const tables = await db
      .select({ id: dataTables.id })
      .from(dataTables)
      .where(isNull(dataTables.deletedAt))
      .orderBy(desc(dataTables.id))
    for (const { id } of tables) await purgeRecords(db, id, before)
    const removed = goneTables.length + goneFields.length + baseIds.length
    if (removed > 0) log.info({ removed }, 'đã dọn thùng rác của mục Dữ liệu')
  }
}
