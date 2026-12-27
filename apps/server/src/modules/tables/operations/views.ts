import { Id, OK, Ok, View, ViewConfig, ViewKind } from '@simple/contracts'
import { dataViews } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { requireTable } from '../access'
import { announce } from '../announce'
import { viewsFor } from '../audience'
import { findViews, insertView, loadTable, toView } from '../tables.repo'
import { keepUnseen, viewConfig, viewFor } from '../view-config'

const Name = z.string().trim().min(1).max(80)
const MAX_VIEWS = 50

async function openView(ctx: OperationContext, id: string) {
  const [row] = await ctx.tx.select().from(dataViews).where(eq(dataViews.id, id)).for('update')
  if (!row) throw notFound('cách xem')
  const table = await loadTable(ctx.tx, ctx.principal, row.tableId, { need: 'edit' })
  const view = (await viewsFor(ctx.tx, ctx.principal, table)).find((item) => item.id === id)
  if (!view) throw notFound('cách xem')
  // Cách xem dành riêng cho vài nhóm thì bộ lọc của nó là do người chia sẻ đặt.
  if (view.limited) {
    if (!ctx.principal.permissions.has('data.build')) {
      throw new AppError('forbidden', 'Cách xem này do người dựng bảng đặt nên bạn không sửa được')
    }
    await requireTable(ctx.tx, ctx.principal, table, 'build')
  }
  return { view: { ...toView(row), groupIds: view.groupIds, userIds: view.userIds }, table }
}

export const createView = defineOperation({
  name: 'views.create',
  summary:
    'Lưu một cách xem: lưới, Kanban, thư viện hoặc lịch, kèm bộ lọc và cách sắp xếp. Cả bảng cùng thấy',
  kind: 'mutation',
  input: z.object({
    tableId: Id,
    name: Name,
    type: ViewKind.default('grid'),
    config: ViewConfig.partial().default({}),
  }),
  output: View,
  permission: 'data.write',
  http: { method: 'POST', path: '/v1/tables/:tableId/views' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { tableId, name, type, config }) => {
    const table = await loadTable(ctx.tx, ctx.principal, tableId, { need: 'edit' })
    if ((await findViews(ctx.tx, tableId)).length >= MAX_VIEWS) {
      throw new AppError('bad_request', `Mỗi bảng có nhiều nhất ${MAX_VIEWS} cách xem`)
    }
    const view = await insertView(ctx.tx, {
      tableId,
      name,
      type,
      config: viewConfig(type, config, table.fields),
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
        config: keepUnseen(
          table,
          view.config,
          viewConfig(view.type, config ?? {}, table.fields, view.config, table.all),
        ),
      })
      .where(eq(dataViews.id, id))
      .returning()
    if (!row) throw notFound('cách xem')
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    return viewFor(table, { ...toView(row), groupIds: view.groupIds, userIds: view.userIds })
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
