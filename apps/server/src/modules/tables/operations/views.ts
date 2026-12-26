import { Id, OK, Ok, View, ViewConfig } from '@simple/contracts'
import { dataViews } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { announce } from '../announce'
import type { StoredField } from '../columns'
import { findField, findViews, insertView, loadTable, toView } from '../tables.repo'

const Name = z.string().trim().min(1).max(80)
const MAX_VIEWS = 50

/** Lưu theo mã cột, để đổi tên cột không làm hỏng cách xem. */
const byIds = (config: Partial<ViewConfig>, fields: readonly StoredField[]) => {
  const idOf = (ref: string) => findField(fields, ref).id
  return {
    ...config,
    ...(config.filter && {
      filter: {
        ...config.filter,
        conditions: config.filter.conditions.map((item) => ({ ...item, field: idOf(item.field) })),
      },
    }),
    ...(config.sorts && {
      sorts: config.sorts.map((item) => ({ ...item, field: idOf(item.field) })),
    }),
  }
}

const EMPTY: ViewConfig = {
  filter: { match: 'all', conditions: [] },
  sorts: [],
  hidden: [],
  widths: {},
}

async function openView(ctx: OperationContext, id: string) {
  const [row] = await ctx.tx.select().from(dataViews).where(eq(dataViews.id, id)).for('update')
  if (!row) throw notFound('cách xem')
  const table = await loadTable(ctx.tx, ctx.principal, row.tableId, { need: 'edit' })
  return { view: toView(row), table }
}

export const createView = defineOperation({
  name: 'views.create',
  summary: 'Lưu một cách xem: bộ lọc, cách sắp xếp, độ rộng cột. Mọi người trong bảng cùng thấy',
  kind: 'mutation',
  input: z.object({ tableId: Id, name: Name, config: ViewConfig.partial().default({}) }),
  output: View,
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/views' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { tableId, name, config }) => {
    const table = await loadTable(ctx.tx, ctx.principal, tableId, { need: 'edit' })
    if ((await findViews(ctx.tx, tableId)).length >= MAX_VIEWS) {
      throw new AppError('bad_request', `Mỗi bảng có nhiều nhất ${MAX_VIEWS} cách xem`)
    }
    const view = await insertView(ctx.tx, {
      tableId,
      name,
      config: { ...EMPTY, ...byIds(config, table.fields) },
    })
    await announce(ctx, { baseId: table.baseId, tableId }, 'updated')
    return view
  },
})

export const updateView = defineOperation({
  name: 'views.update',
  summary: 'Đổi tên cách xem hoặc phần đã lưu của nó',
  kind: 'mutation',
  input: z.object({ id: Id, name: Name.optional(), config: ViewConfig.partial().optional() }),
  output: View,
  permission: 'data.write',
  http: { method: 'PATCH', path: '/v1/views/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id, name, config }) => {
    const { view, table } = await openView(ctx, id)
    const [row] = await ctx.tx
      .update(dataViews)
      .set({
        name: name ?? view.name,
        config: { ...view.config, ...(config && byIds(config, table.fields)) },
      })
      .where(eq(dataViews.id, id))
      .returning()
    if (!row) throw notFound('cách xem')
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return toView(row)
  },
})

export const deleteView = defineOperation({
  name: 'views.delete',
  summary: 'Xóa một cách xem. Các dòng không bị ảnh hưởng',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.write',
  http: { method: 'DELETE', path: '/v1/views/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const { table } = await openView(ctx, id)
    if ((await findViews(ctx.tx, table.id)).length <= 1) {
      throw new AppError('bad_request', 'Bảng phải còn ít nhất một cách xem')
    }
    await ctx.tx.delete(dataViews).where(eq(dataViews.id, id))
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return OK
  },
})
