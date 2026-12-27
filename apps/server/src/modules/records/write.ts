import { isFileType, type RecordFields } from '@simple/contracts'
import { dataChanges, dataLinks, uuidv7 } from '@simple/db'
import { and, eq, type SQL, sql } from 'drizzle-orm'
import { AppError, type Issue } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { notifyLive } from '../../platform/live'
import { filesOfTable, releaseFiles } from '../files'
import {
  ARRAY_TYPES,
  assertReadOnly,
  columnOf,
  type Directory,
  displayValue,
  keepInside,
  type LoadedTable,
  type OwnValue,
  ownValues,
  type StoredField,
  type StoredValue,
  searchText,
  storeOf,
} from '../tables'
import { type Cells, readCells } from './cells'
import { forgetKeys } from './heavy'
import { linkedIds, openTables, titlesOf } from './links'
import { findRows } from './records.repo'

export interface Target {
  table: LoadedTable
  directory: Directory
  /** Dòng vào từ file hoặc bộ mẫu, không kích hoạt tự động hóa. */
  imported?: boolean
}
type Action = 'created' | 'updated' | 'deleted' | 'restored'
interface Change {
  id: string
  field: string
  from: string
  to: string
}

/** Quá mức này thì màn hình đang mở tải lại phần đang xem, thay vì lấy từng dòng. */
const LIVE_IDS = 100

interface Extra {
  changes?: ReadonlyMap<string, Change[]>
  changed?: { recordId: string; fieldIds: string[] }[]
  imported?: boolean | undefined
  unlinked?: ReadonlyMap<string, string[]>
}

/** Ghi lịch sử, báo webhook và báo các màn hình đang mở. */
export async function record(
  ctx: OperationContext,
  table: LoadedTable,
  action: Action,
  ids: readonly string[],
  { changes = new Map(), changed, imported, unlinked }: Extra = {},
) {
  if (ids.length === 0) return
  forgetKeys()
  const { principal, tx } = ctx
  const isBot = principal.kind === 'bot'
  const actor = {
    actorKind: isBot
      ? ('bot' as const)
      : principal.userId
        ? ('user' as const)
        : ('system' as const),
    actorId: isBot ? principal.id : principal.userId,
    actorName: principal.name,
    askedBy: principal.askedBy ?? null,
  }
  await tx.insert(dataChanges).values(
    ids.map((recordId) => ({
      tableId: table.id,
      recordId,
      action,
      ...actor,
      changes: changes.get(recordId) ?? [],
      unlinked: unlinked?.get(recordId) ?? null,
      tx: sql`pg_current_xact_id()::text::bigint`,
    })),
  )
  const { id: tableId, baseId } = table
  await ctx.emit('records.changed', {
    baseId,
    tableId,
    action,
    recordIds: [...ids],
    by: { kind: principal.kind, id: principal.id },
    ...(changed && { changed }),
    ...(imported && { imported }),
  })
  await notifyLive(tx, {
    type: 'records',
    baseId,
    tableId,
    ids: ids.length > LIVE_IDS ? null : [...ids],
  })
}

const arrayOf = (field: StoredField, values: readonly StoredValue[]) => {
  const type = field.type as keyof typeof ARRAY_TYPES
  const ready = field.type === 'check' ? values.map((value) => value === true) : values
  return sql`${sql.param([...ready])}::${sql.raw(ARRAY_TYPES[type])}`
}

async function insertLinks(
  ctx: OperationContext,
  rows: readonly { fieldId: string; fromId: string; ids: readonly string[] }[],
) {
  const values = rows.flatMap(({ fieldId, fromId, ids }) =>
    ids.map((toId, position) => ({ fieldId, fromId, toId, position })),
  )
  for (let i = 0; i < values.length; i += 5_000) {
    await ctx.tx.insert(dataLinks).values(values.slice(i, i + 5_000))
  }
}

/** Dòng mới chưa ghi ai phụ trách thì ghi là của người thêm, để họ còn thấy nó. */
function fillOwn(table: LoadedTable, cells: readonly Cells[], own: readonly OwnValue[]) {
  const [first] = own
  const fields = new Map(table.all.map((field) => [field.id, field]))
  const field = first && fields.get(first.fieldId)
  if (!field) return
  for (const { values } of cells) {
    const inside = own.some(({ fieldId, value }) => {
      const known = fields.get(fieldId)
      return known && values.get(known) === value
    })
    if (!inside && (values.get(field) ?? null) === null) values.set(field, first.value)
  }
}

export async function createRecords(
  ctx: OperationContext,
  target: Target,
  inputs: readonly RecordFields[],
  skipped?: Issue[],
): Promise<string[]> {
  const { table } = target
  const cells = await readCells(ctx.tx, ctx.principal, target, inputs, skipped)
  fillOwn(table, cells, await ownValues(ctx.tx, ctx.principal, table.id))
  const ids = cells.map(() => uuidv7())
  const fields = table.all.filter(({ column }) => column)
  const columns = fields.map(({ column }) => sql.identifier(column ?? ''))
  const arrays = fields.map((field) =>
    arrayOf(
      field,
      cells.map(({ values }) => values.get(field) ?? null),
    ),
  )
  const names = sql.join([sql`id`, ...columns], sql`, `)
  await keepInside(
    ctx.tx.execute(sql`
    insert into ${storeOf(table.id)} (${names}, search)
    select ${names}, ${searchText(fields)}
    from unnest(${sql.join([sql`${sql.param(ids)}::uuid[]`, ...arrays], sql`, `)})
      with ordinality as v(${names}, place) order by v.place`),
  )
  await insertLinks(
    ctx,
    cells.flatMap(({ links }, index) =>
      [...links].map(([{ id: fieldId }, linked]) => ({
        fieldId,
        fromId: ids[index] ?? '',
        ids: linked,
      })),
    ),
  )
  await record(ctx, table, 'created', ids, { imported: target.imported })
  return ids
}

export interface RecordEdit {
  id: string
  fields: RecordFields
}

const same = (field: StoredField, a: StoredValue | undefined, b: StoredValue) => {
  if (a === null || a === undefined || b === null) return (a ?? null) === b
  if (field.type === 'number' || field.type === 'money') return Number(a) === Number(b)
  return a === b
}

/** Tên các dòng và các file, để lịch sử ghi chữ chứ không ghi mã. */
async function linkNames(
  ctx: OperationContext,
  { directory, table: { id: tableId } }: Target,
  edits: readonly { field: StoredField; ids: readonly string[] }[],
) {
  const tables = await openTables(
    ctx.tx,
    ctx.principal,
    edits.flatMap(({ field }) => field.linkTableId ?? []),
  )
  const names = new Map<string, string>()
  for (const table of tables.values()) {
    const ids = edits.filter(({ field }) => field.linkTableId === table.id).flatMap((e) => e.ids)
    for (const [id, title] of await titlesOf(ctx.tx, table, [...new Set(ids)], directory)) {
      names.set(id, title)
    }
  }
  const fileIds = edits.flatMap(({ field, ids }) => (isFileType(field.type) ? ids : []))
  for (const [id, { name }] of await filesOfTable(ctx.tx, tableId, fileIds)) names.set(id, name)
  return (ids: readonly string[]) => ids.map((id) => names.get(id) ?? '…').join(', ')
}

/** Các dòng cùng sửa một bộ cột được ghi trong một câu lệnh. Ô không gửi lên thì giữ nguyên. */
async function writeValues(
  ctx: OperationContext,
  table: LoadedTable,
  edits: readonly { id: string; values: Cells['values'] }[],
) {
  const groups = new Map<string, { fields: StoredField[]; rows: typeof edits }>()
  for (const edit of edits) {
    if (edit.values.size === 0) continue
    const fields = table.fields.filter((field) => edit.values.has(field))
    const key = fields.map(({ id }) => id).join()
    const group = groups.get(key) ?? { fields, rows: [] }
    groups.set(key, { fields, rows: [...group.rows, edit] })
  }
  for (const { fields, rows } of groups.values()) {
    const arrays = fields.map((field) =>
      arrayOf(
        field,
        rows.map(({ values }) => values.get(field) ?? null),
      ),
    )
    const names = fields.map(({ column }) => sql.identifier(column ?? ''))
    const sets = names.map((name) => sql`${name} = v.${name}`)
    const partOf = (field: StoredField): SQL =>
      columnOf(field, fields.includes(field) ? 'v.' : 't.')
    await keepInside(
      ctx.tx.execute(sql`
      update ${storeOf(table.id)} t set ${sql.join(sets, sql`, `)}, updated_at = now(),
        search = ${searchText(table.all, partOf)}
      from unnest(${sql.join([sql`${sql.param(rows.map(({ id }) => id))}::uuid[]`, ...arrays], sql`, `)})
        as v(${sql.join([sql`id`, ...names], sql`, `)})
      where t.id = v.id`),
    )
  }
}

export async function updateRecords(
  ctx: OperationContext,
  target: Target,
  edits: readonly RecordEdit[],
  skipped?: Issue[],
): Promise<string[]> {
  const { table, directory } = target
  const ids = edits.map(({ id }) => id)
  if (new Set(ids).size !== ids.length) {
    throw new AppError('bad_request', 'Một dòng chỉ được có mặt một lần trong mỗi lần gửi')
  }
  const cells = await readCells(
    ctx.tx,
    ctx.principal,
    target,
    edits.map(({ fields }) => fields),
    skipped,
  )
  const rows = new Map(
    (
      await findRows(ctx.tx, table, ids, {
        lock: true,
        fields: table.fields.filter(({ column }) => column),
      })
    ).map((row) => [row.id, row]),
  )
  const missing = ids.filter((id) => !rows.has(id))
  if (missing.length > 0) {
    await assertReadOnly(ctx.tx, table.id, missing)
    throw new AppError('not_found', `Không tìm thấy ${missing.length} dòng: ${missing[0]}`)
  }
  const touched = new Set(cells.flatMap(({ links }) => [...links.keys()]))
  const linked = await linkedIds(ctx.tx, [...touched], ids)

  const changes = new Map<string, Change[]>()
  const touchedFields = new Map<string, string[]>()
  const note = (id: string, field: StoredField, from: string, to: string) => {
    changes.set(id, [...(changes.get(id) ?? []), { id: field.id, field: field.name, from, to }])
    touchedFields.set(id, [...(touchedFields.get(id) ?? []), field.id])
  }
  const valueEdits: { id: string; values: Cells['values'] }[] = []
  const linkEdits: { id: string; field: StoredField; before: string[]; after: string[] }[] = []
  edits.forEach(({ id }, index) => {
    const { values = new Map(), links = new Map() } = cells[index] ?? {}
    const changed: Cells['values'] = new Map()
    for (const [field, value] of values as Cells['values']) {
      const before = rows.get(id)?.[field.column ?? '']
      if (same(field, before, value)) continue
      changed.set(field, value)
      note(id, field, displayValue(field, before, directory), displayValue(field, value, directory))
    }
    valueEdits.push({ id, values: changed })
    for (const [field, after] of links as Cells['links']) {
      const before = linked.get(field.id)?.get(id) ?? []
      if (before.join() !== after.join()) linkEdits.push({ id, field, before, after })
    }
  })

  const unlinked = new Map<string, string[]>()
  await writeValues(ctx, table, valueEdits)
  if (linkEdits.length > 0) {
    const nameOf = await linkNames(
      ctx,
      target,
      linkEdits.map(({ field, before, after }) => ({ field, ids: [...before, ...after] })),
    )
    for (const { id, field, before, after } of linkEdits) {
      note(id, field, nameOf(before), nameOf(after))
      const left = before.filter((item) => !after.includes(item))
      if (!isFileType(field.type)) unlinked.set(id, [...(unlinked.get(id) ?? []), ...left])
      await ctx.tx
        .delete(dataLinks)
        .where(and(eq(dataLinks.fieldId, field.id), eq(dataLinks.fromId, id)))
    }
    await insertLinks(
      ctx,
      linkEdits.map(({ id, field, after }) => ({ fieldId: field.id, fromId: id, ids: after })),
    )
    const dropped = linkEdits.flatMap(({ field, before, after }) =>
      isFileType(field.type) ? before.filter((id) => !after.includes(id)) : [],
    )
    if (dropped.length > 0) await releaseFiles(ctx.tx, dropped)
    const onlyLinks = linkEdits.map(({ id }) => id)
    await ctx.tx.execute(sql`update ${storeOf(table.id)} set updated_at = now()
      where id = any(${sql.param(onlyLinks)}::uuid[])`)
  }
  await record(ctx, table, 'updated', [...changes.keys()], {
    changes,
    unlinked,
    changed: [...touchedFields].map(([recordId, fieldIds]) => ({ recordId, fieldIds })),
    imported: target.imported,
  })
  return ids
}

/** Xóa là bỏ vào thùng rác. Trả về những dòng thật sự vừa đổi. */
export async function moveRecords(
  ctx: OperationContext,
  table: LoadedTable,
  ids: readonly string[],
  action: 'deleted' | 'restored',
): Promise<string[]> {
  const gone = action === 'deleted'
  const { rows } = await ctx.tx.execute<{ id: string }>(sql`
    update ${storeOf(table.id)} set deleted_at = ${gone ? sql`now()` : sql`null`}
    where id = any(${sql.param([...ids])}::uuid[])
      and deleted_at is ${gone ? sql`null` : sql`not null`}
    returning id`)
  const moved = rows.map(({ id }) => id)
  await record(ctx, table, action, moved)
  return moved
}
