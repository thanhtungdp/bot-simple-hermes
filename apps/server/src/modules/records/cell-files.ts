import { type FileInfo, IMAGE_MIME, isFileType, maxFilesOf } from '@simple/contracts'
import type { Tx } from '@simple/db'
import type { Issue } from '../../kernel/errors'
import { filesOfTable } from '../files'
import type { StoredField } from '../tables'
import type { PendingLink } from './cells'
import { linkedIds } from './links'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Chỉ nhận file đã tải lên đúng bảng này, nên không lấy được file của nơi mình không xem được. */
export async function resolveFiles(
  tx: Tx,
  tableId: string,
  field: StoredField,
  pending: readonly PendingLink[],
  issues: Issue[],
) {
  const refs = [...new Set(pending.flatMap((item) => item.refs))]
  const known = await filesOfTable(
    tx,
    tableId,
    refs.filter((ref) => UUID.test(ref)),
  )
  const most = maxFilesOf(field.type)
  for (const { path, refs: wanted, cells } of pending) {
    const ids = [...new Set(wanted)]
    if (ids.length > most) {
      issues.push({ path, message: `Cột ${field.name} giữ nhiều nhất ${most} file mỗi ô` })
    }
    for (const id of ids) {
      const file = known.get(id)
      if (!file) {
        issues.push({ path, message: `Không có file "${id.slice(0, 60)}" trong bảng này` })
      } else if (field.type !== 'file' && !IMAGE_MIME.test(file.mime)) {
        issues.push({ path, message: `${file.name.slice(0, 60)} không phải là ảnh` })
      }
    }
    cells.links.set(field, ids)
  }
}

/** File trong từng ô, theo cột rồi theo dòng. */
export async function filesInCells(
  tx: Tx,
  tableId: string,
  fields: readonly StoredField[],
  recordIds: readonly string[],
): Promise<Map<string, Map<string, FileInfo[]>>> {
  const ids = await linkedIds(
    tx,
    fields.filter(({ type }) => isFileType(type)),
    recordIds,
  )
  const wanted = [...ids.values()].flatMap((byRecord) => [...byRecord.values()].flat())
  const known = await filesOfTable(tx, tableId, [...new Set(wanted)])
  return new Map(
    [...ids].map(([fieldId, byRecord]) => [
      fieldId,
      new Map(
        [...byRecord].map(([recordId, list]) => [
          recordId,
          list.flatMap((id) => known.get(id) ?? []),
        ]),
      ),
    ]),
  )
}
