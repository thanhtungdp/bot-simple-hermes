import {
  autoText,
  type CellInput,
  isComputed,
  type RecordFields,
  readAuto,
} from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import { AppError, type Issue } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { aliveRows } from '../../platform/row-scope'
import {
  columnOf,
  type Directory,
  findField,
  isJoined,
  isTextual,
  type LoadedTable,
  readValue,
  type StoredField,
  type StoredValue,
  sortKey,
  storeOf,
} from '../tables'
import { resolveFiles } from './cell-files'
import { type OpenTable, openTables } from './links'

/** Các ô của một dòng sau khi đọc xong. Ô liên kết là danh sách mã dòng, ô file là danh sách mã file. */
export interface Cells {
  values: Map<StoredField, StoredValue>
  links: Map<StoredField, string[]>
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

const refsOf = (input: CellInput): string[] =>
  (Array.isArray(input) ? input : input === null ? [] : [String(input)])
    .map((item) => item.trim())
    .filter(Boolean)

/** File xuất ra ghi nhiều dòng liên kết trong một ô, cách nhau bằng dấu phẩy. */
const partsOf = (ref: string) => {
  const parts = ref.split(/[,;\n]/).map((part) => part.trim())
  return parts.length > 1 ? parts.filter(Boolean) : []
}
const withParts = (ref: string) => [ref, ...partsOf(ref)]

export interface PendingLink {
  path: string
  refs: string[]
  cells: Cells
}

/** Tra mã hoặc tên dòng ở bảng được liên kết, một lần cho mọi ô của cùng một cột. */
async function resolveLinks(
  tx: Tx,
  table: OpenTable,
  field: StoredField,
  pending: readonly PendingLink[],
  issues: Issue[],
) {
  const refs = [...new Set(pending.flatMap((item) => item.refs.flatMap(withParts)))]
  const ids = refs.filter((ref) => UUID.test(ref))
  const { id: tableId, primary } = table
  const { auto } = primary
  /** Gõ `dh-12` cũng ra dòng DH-0012. */
  const nameOf = (ref: string) => {
    const seq = auto && !UUID.test(ref) ? readAuto(auto, ref) : null
    return auto && seq !== null ? autoText(auto, seq) : ref
  }
  const names: StoredValue[] = refs.filter((ref) => !UUID.test(ref)).map(nameOf)
  const seqs = auto ? names.flatMap((name) => readAuto(auto, String(name)) ?? []) : []
  const byName = auto
    ? sql`seq = any(${sql.param(seqs)}::bigint[])`
    : isTextual(primary)
      ? sql`${sortKey(primary)} = any(${sql.param(names.map((name) => String(name).slice(0, 200)))}::text[])`
      : sql`${columnOf(primary)}::text = any(${sql.param(names)}::text[])`
  const { rows } = await tx.execute<{ id: string; title: string | null }>(sql`
    select id, ${columnOf(primary)}::text as title from ${storeOf(tableId)}
    where deleted_at is null and (id = any(${sql.param(ids)}::uuid[])
      ${names.length > 0 ? sql`or ${byName}` : sql``}) limit 5000`)
  const found = new Map<string, string[]>()
  for (const { id, title } of rows) {
    found.set(id, [id])
    if (title !== null) found.set(title, [...(found.get(title) ?? []), id])
  }
  // Ô đang nối tới dòng người này không được xem thì vẫn giữ được liên kết đó khi sửa.
  const unseen = ids.filter((id) => !found.has(id))
  for (const id of await aliveRows(tx, tableId, unseen)) found.set(id, [id])
  for (const { path, refs: wanted, cells } of pending) {
    const linked: string[] = []
    for (const ref of wanted) {
      const matches = found.get(nameOf(ref)) ?? []
      const parts = matches.length === 0 ? partsOf(ref).map((part) => found.get(nameOf(part))) : []
      if (matches.length === 1 && matches[0]) linked.push(matches[0])
      else if (parts.length > 0 && parts.every((part) => part?.length === 1)) {
        linked.push(...parts.flatMap((part) => part ?? []))
      } else {
        const message = matches.length
          ? `Bảng ${table.name} có ${matches.length} dòng tên "${ref.slice(0, 60)}", hãy dùng mã dòng`
          : `Bảng ${table.name} không có dòng "${ref.slice(0, 60)}"`
        issues.push({ path, message })
      }
    }
    const ids = [...new Set(linked)]
    if (field.single && ids.length > 1) {
      issues.push({ path, message: `Cột ${field.name} chỉ chọn được một dòng` })
      continue
    }
    // Không tìm ra dòng nào thì coi như không gửi ô này, để nhập từ file không xóa liên kết cũ.
    if (ids.length > 0 || wanted.length === 0) cells.links.set(field, ids)
  }
}

/**
 * Đọc mọi ô được gửi lên. Có ô nào sai thì không ghi gì và nói rõ ô nào sai vì sao. Khi nhập từ
 * file thì đưa thêm `skipped`: ô sai được bỏ qua và ghi vào đó.
 */
export async function readCells(
  tx: Tx,
  principal: Principal,
  { table, directory }: { table: LoadedTable; directory: Directory },
  records: readonly RecordFields[],
  skipped?: Issue[],
): Promise<Cells[]> {
  const issues = skipped ?? []
  const pending = new Map<StoredField, PendingLink[]>()
  const known = new Map<string, StoredField>()
  const fieldOf = (ref: string) => {
    const field = known.get(ref) ?? findField(table.fields, ref)
    known.set(ref, field)
    return field
  }
  const result = records.map((record, index) => {
    const cells: Cells = { values: new Map(), links: new Map() }
    for (const [ref, input] of Object.entries(record)) {
      const field = fieldOf(ref)
      const path = `${index}.${field.name}`
      if (isComputed(field.type)) {
        issues.push({ path, message: `Cột ${field.name} do máy tự tính, không ghi vào được` })
        continue
      }
      if (field.locked) {
        issues.push({ path, message: `Bạn chỉ được xem cột ${field.name}` })
        continue
      }
      if (isJoined(field.type)) {
        const list = pending.get(field) ?? []
        list.push({ path, refs: refsOf(input), cells })
        pending.set(field, list)
        continue
      }
      const reading = readValue(field, input, directory)
      if ('problem' in reading) issues.push({ path, message: reading.problem })
      else cells.values.set(field, reading.value)
    }
    return cells
  })
  if (pending.size > 0) {
    const tables = await openTables(
      tx,
      principal,
      [...pending.keys()].flatMap(({ linkTableId }) => linkTableId ?? []),
    )
    for (const [field, items] of pending) {
      if (field.type !== 'link') {
        await resolveFiles(tx, table.id, field, items, issues)
        continue
      }
      const linked = tables.get(field.linkTableId ?? '')
      if (!linked) {
        throw new AppError('forbidden', `Bạn không xem được bảng mà cột ${field.name} liên kết tới`)
      }
      await resolveLinks(tx, linked, field, items, issues)
    }
  }
  if (issues.length > 0 && !skipped) {
    throw new AppError('bad_request', 'Có ô không ghi được', issues.slice(0, 50))
  }
  return result
}
