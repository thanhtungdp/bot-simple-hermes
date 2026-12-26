import type { OperationContext } from '../../kernel/operation'
import { findFields, findTables, publicField } from '../tables'
import { findWidgets, insertWidgets } from './dashboards.repo'
import { suggestWidgets } from './suggest'

/** Dựng trang tổng quan theo các bảng đang có. Đã có ô nào thì để nguyên. */
export async function buildDashboard(
  { tx }: OperationContext,
  baseId: string,
  locale: 'vi' | 'en',
) {
  const known = await findWidgets(tx, baseId)
  if (known.length > 0) return known
  const tables = await findTables(tx, [baseId])
  const fields = await findFields(
    tx,
    tables.map(({ id }) => id),
  )
  const sources = tables.map(({ id, name }) => ({
    id,
    name,
    fields: fields.filter(({ tableId }) => tableId === id).map(publicField),
  }))
  return insertWidgets(tx, baseId, 0, suggestWidgets(sources, locale))
}
