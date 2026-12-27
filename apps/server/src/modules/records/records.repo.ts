import {
  autoText,
  type CellValue,
  type Condition,
  type Filter,
  kindOf,
  type RecordQuery,
  type TableRecord,
} from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import {
  columnOf,
  type Directory,
  displayValue,
  findField,
  type LoadedTable,
  loadDirectory,
  loadTable,
  ownValues,
  type StoredField,
  type StoredValue,
  slotOf,
  storeOf,
  viewsFor,
} from '../tables'
import { filesInCells } from './cell-files'
import { type FilterContext, whereOf, wordsOf } from './filters'
import { pageKeys } from './heavy'
import { linkedRecords, recordsLinkedTo, titlesFor } from './links'

export type StoredRow = Record<string, StoredValue> & {
  id: string
  seq: string
  created_at: string
  updated_at: string
}

export type Format = 'ids' | 'names'

const localToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format()

export const contextFor = async (
  tx: Tx,
  table: LoadedTable,
  today = localToday(),
  viewer: string | null = null,
): Promise<FilterContext> => ({
  viewer,
  fields: table.fields,
  directory: await loadDirectory(tx),
  today,
  veiled: table.all.length > table.fields.length,
})

/**
 * PostgreSQL đã tự lọc theo quy tắc xem dòng, nhưng không đoán được quy tắc giữ lại bao nhiêu dòng.
 * Nói rõ giá trị ở đây để nó chọn cách tìm nhanh cho người chỉ có vài dòng trong bảng triệu dòng.
 */
async function hintOf(tx: Tx, principal: Principal, table: LoadedTable) {
  const own = table.partial ? await ownValues(tx, principal, table.id) : []
  const parts = own.flatMap(({ fieldId, value }) => {
    const field = table.all.find(({ id }) => id === fieldId)
    return field ? [sql`${columnOf(field, 't.')} = ${value}`] : []
  })
  return parts.length > 0 ? sql` and (${sql.join(parts, sql` or `)})` : sql``
}

/** Bộ lọc gửi kèm thắng bộ lọc đã lưu của cách xem. */
export async function resolveScope(
  tx: Tx,
  principal: Principal,
  input: Pick<RecordQuery, 'tableId' | 'viewId' | 'filter' | 'also' | 'sorts' | 'search' | 'today'>,
) {
  const table = await loadTable(tx, principal, input.tableId)
  const context = await contextFor(tx, table, input.today, principal.userId)
  const saved = input.viewId
    ? (await viewsFor(tx, principal, table)).find(({ id }) => id === input.viewId)
    : undefined
  if (input.viewId && !saved) throw new AppError('not_found', 'Không tìm thấy cách xem')
  // Cách xem có thể còn nhắc tới cột đã xóa.
  const alive = ({ field }: { field: string }) => table.fields.some(({ id }) => id === field)
  const filter = saved && {
    ...saved.config.filter,
    conditions: saved.config.filter.conditions.filter(alive),
  }
  const sorts = input.sorts ?? saved?.config.sorts.filter(alive) ?? []
  const given = input.filter && { match: 'all' as const, ...input.filter }
  context.titles = await titlesFor(tx, principal, table, sorts)
  const linked = await recordsLinkedTo(tx, principal, table.fields, wordsOf(input.search))
  const hint = await hintOf(tx, principal, table)
  const conditionsOf = (main: Filter | undefined, also: readonly Condition[]) => {
    const where = whereOf(context, { filter: main, search: input.search, linked })
    const more = { filter: { match: 'all' as const, conditions: [...also] } }
    return also.length > 0
      ? sql`${where} and ${whereOf(context, more)}${hint}`
      : sql`${where}${hint}`
  }
  const scope = {
    table,
    context,
    sorts: sorts.map((sort) => ({ desc: false, ...sort })),
    filter: given ?? filter,
    also: input.also ?? [],
    searches: Boolean(input.search),
    conditionsOf,
  }
  return { ...scope, where: conditionsOf(scope.filter, scope.also) }
}

export type RecordScope = Awaited<ReturnType<typeof resolveScope>>

export const columnsOf = (fields: readonly StoredField[], prefix = '') =>
  sql.join(
    [
      sql`id, seq, created_at, updated_at`,
      ...fields
        .filter(slotOf)
        .map((field) => sql`${columnOf(field, prefix)} as ${sql.identifier(slotOf(field) ?? '')}`),
    ],
    sql`, `,
  )

/** Người đang gọi thấy dòng này, kể cả khi nó nằm trong thùng rác. */
export async function isVisible(tx: Tx, tableId: string, id: string) {
  const { rows } = await tx.execute(sql`select 1 from ${storeOf(tableId)} where id = ${id}`)
  return rows.length > 0
}

/** Đọc các dòng theo mã, giữ đúng thứ tự đã cho. */
export async function findRows(
  tx: Tx,
  table: LoadedTable,
  ids: readonly string[],
  { fields = table.fields, lock = false }: { fields?: readonly StoredField[]; lock?: boolean } = {},
): Promise<StoredRow[]> {
  if (ids.length === 0) return []
  const { rows } = await tx.execute<StoredRow>(sql`
    select ${columnsOf(fields)} from ${storeOf(table.id)}
    where id = any(${sql.param([...ids])}::uuid[]) and deleted_at is null
    ${lock ? sql`order by id for update` : sql``}`)
  const byId = new Map(rows.map((row) => [row.id, row]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

function cellOf(
  field: StoredField,
  value: StoredValue | undefined,
  format: Format,
  directory: Directory,
): CellValue | undefined {
  if (value === null || value === undefined) return undefined
  if (['number', 'money'].includes(kindOf(field))) {
    const number = Number(value)
    return Number.isFinite(number) ? number : undefined
  }
  if (format === 'names' && (field.type === 'select' || field.type === 'person')) {
    return displayValue(field, value, directory)
  }
  return value
}

export async function toRecords(
  tx: Tx,
  principal: Principal,
  rows: readonly StoredRow[],
  {
    fields,
    directory,
    format = 'ids',
  }: { fields: readonly StoredField[]; directory: Directory; format?: Format },
): Promise<TableRecord[]> {
  const ids = rows.map(({ id }) => id)
  const links: Map<string, Map<string, CellValue & unknown[]>> = await linkedRecords(
    tx,
    principal,
    fields,
    ids,
    directory,
  )
  const [tableId] = fields.map((field) => field.tableId)
  if (tableId) {
    for (const [fieldId, cells] of await filesInCells(tx, tableId, fields, ids)) {
      links.set(fieldId, cells)
    }
  }
  return rows.map((row) => {
    const cells: Record<string, CellValue> = {}
    for (const field of fields) {
      const linked = links.get(field.id)?.get(row.id)
      const slot = slotOf(field)
      const value = field.auto
        ? autoText(field.auto, Number(row.seq))
        : slot
          ? cellOf(field, row[slot], format, directory)
          : linked?.length
            ? linked
            : undefined
      if (value !== undefined) cells[format === 'names' ? field.name : field.id] = value
    }
    return {
      id: row.id,
      seq: Number(row.seq),
      fields: cells,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    }
  })
}

const CURSOR = /^([so])(\d{1,15})$/

function readCursor(cursor: string | undefined) {
  if (!cursor) return undefined
  const [, kind, value] = CURSOR.exec(cursor) ?? []
  if (!kind) throw new AppError('bad_request', 'cursor không hợp lệ')
  return { kind, value: Number(value) }
}

/**
 * Một trang dòng. Bước đầu chỉ tìm số thứ tự, thường nằm trọn trong chỉ mục nên nhảy tới giữa bảng
 * triệu dòng vẫn nhanh. Bước sau mới đọc đủ các ô của đúng trang đó.
 */
export async function findPage(
  tx: Tx,
  principal: Principal,
  input: RecordQuery & { limit: number; format: Format },
) {
  const scope = await resolveScope(tx, principal, input)
  const { table, context, sorts } = scope
  const cursor = readCursor(input.cursor)
  const offset = input.offset ?? (cursor?.kind === 'o' ? cursor.value : 0)
  // Không sắp xếp thì đi tiếp từ dòng cuối, nên thêm bớt dòng giữa chừng không làm sót hay lặp.
  const after = cursor?.kind === 's' ? sql` and t.seq > ${cursor.value}` : sql``
  const store = storeOf(table.id)
  const keys = await pageKeys(tx, principal, scope, { after, offset, limit: input.limit + 1 })
  const seqs = keys.slice(0, input.limit)
  const chosen = input.fields?.map((ref) => findField(table.fields, ref)) ?? table.fields
  const { rows } =
    seqs.length === 0
      ? { rows: [] }
      : await tx.execute<StoredRow>(sql`
          select ${columnsOf(chosen)} from ${store}
          where seq = any(${sql.param(seqs)}::bigint[]) and deleted_at is null`)
  const bySeq = new Map(rows.map((row) => [row.seq, row]))
  const last = seqs.at(-1)
  const more = keys.length > input.limit
  const next = sorts.length === 0 ? `s${last}` : `o${offset + input.limit}`
  return {
    items: await toRecords(
      tx,
      principal,
      seqs.flatMap((seq) => bySeq.get(seq) ?? []),
      { fields: chosen, directory: context.directory, format: input.format },
    ),
    nextCursor: more ? next : null,
  }
}

/** Một dòng cùng bảng chứa nó. Không có, hoặc không được xem, thì báo không tìm thấy. */
export async function readRecord(
  tx: Tx,
  principal: Principal,
  { tableId, id, format }: { tableId: string; id: string; format: Format },
) {
  const table = await loadTable(tx, principal, tableId)
  const { directory } = await contextFor(tx, table)
  const [record] = await toRecords(tx, principal, await findRows(tx, table, [id]), {
    fields: table.fields,
    directory,
    format,
  })
  if (!record) throw notFound('dòng')
  return { table, record }
}
