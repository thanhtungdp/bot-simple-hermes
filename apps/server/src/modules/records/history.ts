import type { Tx } from '@simple/db'
import type { Principal } from '../../kernel/principal'
import type { LoadedTable } from '../tables'
import { openTables } from './links'

/**
 * Phần lịch sử mà người gọi được đọc: bỏ cột bị che, và cột liên kết tới bảng họ không xem được vì
 * lịch sử ghi tên dòng của bảng đó. Người thấy hết thì đọc được cả cột đã xóa.
 */
export async function seenChanges(
  tx: Tx,
  principal: Principal,
  { all, fields }: LoadedTable,
): Promise<(change: { id?: string; field: string }) => boolean> {
  const links = fields.filter(({ type }) => type === 'link')
  const open = await openTables(
    tx,
    principal,
    links.flatMap(({ linkTableId }) => linkTableId ?? []),
  )
  const shut = links.filter(({ linkTableId }) => !linkTableId || !open.has(linkTableId))
  if (all.length === fields.length && shut.length === 0) return () => true
  const seen = fields.filter((field) => !shut.includes(field))
  const ids = new Set(seen.map(({ id }) => id))
  const names = new Set(seen.map(({ name }) => name))
  // Lịch sử cũ chỉ ghi tên cột. Không chắc là cột nào thì không cho xem.
  return ({ id, field }) => (id ? ids.has(id) : names.has(field))
}
