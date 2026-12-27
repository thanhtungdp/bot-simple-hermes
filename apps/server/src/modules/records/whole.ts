import { createHash } from 'node:crypto'
import type { WholePage, WholeQuery } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { readSetting } from '../../platform/settings'
import {
  findFields,
  type LoadedTable,
  loadTable,
  openTableRows,
  ownValues,
  reachableBases,
  type StoredField,
  storeOf,
} from '../tables'
import { columnsOf, contextFor, findRows, type StoredRow, toRecords } from './records.repo'

const PART = 2_000
/** Đổi nhiều hơn mức này thì tải lại cả bảng còn nhanh hơn. */
const MAX_CHANGED = 1_000
/** Bảng quá nhiều cột thì vài nghìn dòng cũng đã nặng cho máy người dùng. */
const MAX_CELLS = 200_000
/** Thùng rác được dọn sau 30 ngày, lịch sử của dòng bị dọn cũng mất theo. */
const MAX_AGE = 7 * 86_400_000

interface Mark {
  shape: string
  tx: bigint
  at: number
}
const writeMark = ({ shape, tx, at }: Mark) => [shape, tx, at].join('.')
function readMark(text: string | undefined): Mark | undefined {
  const [, shape, tx, at] = /^([\w-]+)\.(\d{1,19})\.(\d{1,15})$/.exec(text ?? '') ?? []
  return shape && tx && at ? { shape, tx: BigInt(tx), at: Number(at) } : undefined
}

/** Cả bảng dữ liệu được đọc, gồm bảng này và những bảng nó liên kết tới hoặc tính theo. */
const tablesBehind = ({ id, fields }: LoadedTable) => [
  ...new Set([
    id,
    ...fields.flatMap(({ linkTableId }) => linkTableId ?? []),
    ...fields.flatMap(({ uses = [] }) => uses.map(({ tableId }) => tableId)),
  ]),
]

/**
 * Mọi thứ ngoài các dòng mà làm người này thấy khác đi: cột, quyền, quy tắc xem dòng, tên người,
 * ngày hôm nay. Một trong số đó đổi thì bản trên máy phải tải lại từ đầu.
 */
async function shapeFor(tx: Tx, principal: Principal, table: LoadedTable, tables: string[]) {
  const { today, directory } = await contextFor(tx, table)
  const own = []
  for (const id of tables) own.push(await ownValues(tx, principal, id))
  const parts = [
    principal.userId,
    today,
    directory.sorted.map((id) => [id, directory.nameOf(id)]),
    await reachableBases(tx, principal),
    (await openTableRows(tx, tables)).map(({ id }) => id),
    await findFields(tx, tables),
    table.fields.map(({ id }) => id),
    own,
    await readSetting(tx, 'history'),
  ]
  const text = JSON.stringify(parts, (_key, value) =>
    value instanceof Map || value instanceof Set ? [...value] : value,
  )
  return createHash('sha256').update(text).digest('base64url').slice(0, 24)
}

/**
 * Những dòng của bảng này có thể đã khác từ lần trước. Dòng ở bảng khác đổi thì đi theo các mối nối
 * mà cột liên kết và công thức dùng tới. `undefined` là quá nhiều.
 */
async function changedSince(tx: Tx, table: LoadedTable, tables: string[], since: bigint) {
  const { rows } = await tx.execute<{ record_id: string; own: boolean; unlinked: string[] | null }>(
    sql`select record_id, table_id = ${table.id} as own, unlinked from data_changes
      where table_id = any(${sql.param(tables)}::uuid[]) and tx >= ${since}
      limit ${MAX_CHANGED + 1}`,
  )
  if (rows.length > MAX_CHANGED) return undefined
  const own = new Set(rows.flatMap((row) => (row.own ? row.record_id : [])))
  const reached = new Set(rows.flatMap((row) => [row.record_id, ...(row.unlinked ?? [])]))
  // Công thức đi được cả hai chiều của mối nối, còn tên trong ô liên kết chỉ đi từ dòng được nối.
  const used = [...new Set(table.fields.flatMap(({ uses = [] }) => uses.map(({ id }) => id)))]
  const shown = table.fields.flatMap(({ id, type }) => (type === 'link' ? id : []))
  let next = [...reached]
  while (next.length > 0 && used.length + shown.length > 0) {
    const from = sql.param(next)
    const found = await tx.execute<{ id: string }>(sql`
      select from_id as id from data_links
        where to_id = any(${from}::uuid[]) and field_id = any(${sql.param([...used, ...shown])}::uuid[])
      union
      select to_id from data_links
        where from_id = any(${from}::uuid[]) and field_id = any(${sql.param(used)}::uuid[])
      limit ${MAX_CHANGED + 1}`)
    next = found.rows.flatMap(({ id }) => (reached.has(id) ? [] : id))
    for (const id of next) reached.add(id)
    if (found.rows.length > MAX_CHANGED || reached.size > MAX_CHANGED) return undefined
  }
  return { own, reached: [...reached] }
}

const holdsSecret = ({ sensitivity, fields }: LoadedTable) =>
  sensitivity === 'secret' || fields.some((field) => field.sensitivity === 'secret')

export async function readWhole(
  tx: Tx,
  principal: Principal,
  { tableId, since, after, most }: Required<Pick<WholeQuery, 'tableId' | 'most'>> & WholeQuery,
): Promise<WholePage> {
  // Lấy số giao dịch trước khi đọc dòng: thà lần sau lấy thừa còn hơn sót.
  const { rows: moments } = await tx.execute<{ tx: string }>(
    sql`select pg_snapshot_xmin(pg_current_snapshot())::text as tx`,
  )
  const table = await loadTable(tx, principal, tableId)
  const tables = tablesBehind(table)
  const now: Mark = {
    shape: await shapeFor(tx, principal, table, tables),
    tx: BigInt(moments[0]?.tx ?? 0),
    at: Date.now(),
  }
  const watch = tables.filter((id) => id !== tableId)
  const answer = { mark: writeMark(now), items: [], gone: [], next: null, watch }
  const limit = Math.min(most, Math.floor(MAX_CELLS / table.fields.length))
  if (holdsSecret(table)) return { ...answer, kind: 'no' }
  const { directory } = await contextFor(tx, table)
  const read = (rows: readonly StoredRow[], fields: readonly StoredField[] = table.fields) =>
    toRecords(tx, principal, rows, { fields, directory })

  const store = storeOf(tableId)
  if (after === undefined) {
    const { rows } = await tx.execute<{ count: string }>(sql`
      select count(*) as count from
        (select 1 from ${store} where deleted_at is null limit ${limit + 1}) as alive`)
    if (Number(rows[0]?.count) > limit) return { ...answer, kind: 'no' }
  }

  const before = readMark(since)
  const follows = before?.shape === now.shape && before.tx <= now.tx && now.at - before.at < MAX_AGE
  const changed = follows ? await changedSince(tx, table, tables, before.tx) : undefined
  if (changed) {
    const rows = await findRows(tx, table, changed.reached)
    const left = new Set(rows.map(({ id }) => id))
    return {
      ...answer,
      kind: 'changes',
      items: await read(rows),
      gone: [...changed.own].filter((id) => !left.has(id)),
    }
  }

  const { rows } = await tx.execute<StoredRow>(sql`
    select ${columnsOf(table.fields)} from ${store}
    where deleted_at is null and seq > ${after ?? 0} order by seq limit ${PART}`)
  return {
    ...answer,
    kind: 'part',
    items: await read(rows),
    next: rows.length === PART ? Number(rows.at(-1)?.seq) : null,
  }
}
