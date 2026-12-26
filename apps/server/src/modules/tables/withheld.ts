import type { Tx } from '@simple/db'
import { type Label, labelVeil } from './sensitivity'
import { findFields, type LoadedTable } from './tables.repo'
import { isVeiled } from './veil'

/**
 * Các cột của bảng không được mang ra ngoài: cột có nhãn, công thức tính từ nó, và cột liên kết mà
 * tên dòng bên kia có nhãn.
 */
export async function withheldFields(
  tx: Tx,
  table: LoadedTable,
  labels: readonly Label[],
): Promise<ReadonlySet<string>> {
  const veil = await labelVeil(tx, labels)
  if (veil.bases.size === 0) return new Set()
  const linked = [...new Set(table.all.flatMap(({ linkTableId }) => linkTableId ?? []))]
  const theirs = await findFields(tx, linked)
  const titleOf = (tableId: string) => theirs.find((field) => field.tableId === tableId)
  return new Set(
    table.all.flatMap((field) => {
      const title = field.linkTableId ? titleOf(field.linkTableId) : undefined
      return isVeiled(veil, field) || (title && isVeiled(veil, title)) ? [field.id] : []
    }),
  )
}
