import type { Widget, WidgetConfig } from '@simple/contracts'
import { NewWidget } from '@simple/contracts'
import { dataTables, dataWidgets, type Tx } from '@simple/db'
import { and, asc, eq, isNull } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'

type Row = typeof dataWidgets.$inferSelect

const Stored = NewWidget.omit({ tableId: true, name: true, type: true })

const toWidget = (row: Row): Widget => ({
  ...Stored.parse(row.config),
  id: row.id,
  baseId: row.baseId,
  tableId: row.tableId,
  name: row.name,
  type: row.type as Widget['type'],
  position: row.position,
})

/** Ô của bảng đang nằm trong thùng rác thì ẩn, khôi phục bảng là hiện lại. */
export const findWidgets = async (tx: Tx, baseId: string): Promise<Widget[]> =>
  (
    await tx
      .select({ widget: dataWidgets })
      .from(dataWidgets)
      .innerJoin(dataTables, eq(dataTables.id, dataWidgets.tableId))
      .where(and(eq(dataWidgets.baseId, baseId), isNull(dataTables.deletedAt)))
      .orderBy(asc(dataWidgets.position), asc(dataWidgets.id))
  ).map(({ widget }) => toWidget(widget))

export async function getWidget(tx: Tx, id: string): Promise<Widget> {
  const [row] = await tx.select().from(dataWidgets).where(eq(dataWidgets.id, id))
  if (!row) throw notFound('ô tổng quan')
  return toWidget(row)
}

const valuesOf = ({ tableId, name, type, ...config }: WidgetConfig) => ({
  tableId,
  name,
  type,
  config,
})

export async function insertWidgets(tx: Tx, baseId: string, from: number, items: WidgetConfig[]) {
  if (items.length === 0) return []
  const rows = await tx
    .insert(dataWidgets)
    .values(items.map((item, index) => ({ ...valuesOf(item), baseId, position: from + index })))
    .returning()
  return rows.map(toWidget)
}

export const saveWidget = (tx: Tx, id: string, config: WidgetConfig) =>
  tx.update(dataWidgets).set(valuesOf(config)).where(eq(dataWidgets.id, id))

export async function placeWidgets(tx: Tx, ids: readonly string[]) {
  for (const [position, id] of ids.entries()) {
    await tx.update(dataWidgets).set({ position }).where(eq(dataWidgets.id, id))
  }
}
