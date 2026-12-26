import { Id, Look, MAX_FIELDS, NewField, OK, Ok, Table } from '@simple/contracts'
import { dataTables } from '@simple/db'
import { and, eq, isNotNull } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { requireBase } from '../access'
import { announce } from '../announce'
import { describeTable } from '../describe'
import { assertTableName, findTables, insertTable, loadTable } from '../tables.repo'

const Name = z.string().trim().min(1).max(80)
const MAX_TABLES = 100

export const createTable = defineOperation({
  name: 'tables.create',
  summary: 'Tạo bảng kèm các cột. Cột đầu tiên là tên của dòng: chữ, số, ngày hoặc điện thoại',
  kind: 'mutation',
  input: z.object({
    baseId: Id,
    name: Name,
    look: Look.optional(),
    fields: z
      .array(NewField)
      .min(1)
      .max(MAX_FIELDS)
      .default([{ name: 'Tên', type: 'text' }]),
    viewName: Name.default('Tất cả').describe('Tên của cách xem đầu tiên'),
  }),
  output: Table,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/bases/:baseId/tables' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, input) => {
    const { baseId, name } = input
    await requireBase(ctx.tx, ctx.principal, baseId, 'build')
    await assertTableName(ctx.tx, baseId, name)
    if ((await findTables(ctx.tx, [baseId])).length >= MAX_TABLES) {
      throw new AppError('bad_request', `Mỗi bộ dữ liệu có nhiều nhất ${MAX_TABLES} bảng`)
    }
    const tableId = await insertTable(ctx.tx, ctx.principal, input)
    await announce(ctx, { baseId, tableId }, 'created')
    return describeTable(ctx.tx, ctx.principal, tableId)
  },
})

export const updateTable = defineOperation({
  name: 'tables.update',
  summary: 'Đổi tên, icon hoặc vị trí của bảng',
  kind: 'mutation',
  input: z.object({
    id: Id,
    name: Name.optional(),
    look: Look.nullable().optional(),
    position: z.number().int().min(0).optional(),
  }),
  output: Table,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/tables/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id, name, look, position }) => {
    const { baseId } = await loadTable(ctx.tx, ctx.principal, id, { need: 'build' })
    if (name) {
      await assertTableName(ctx.tx, baseId, name, id)
      await ctx.tx.update(dataTables).set({ name }).where(eq(dataTables.id, id))
    }
    if (look !== undefined) {
      await ctx.tx.update(dataTables).set({ look }).where(eq(dataTables.id, id))
    }
    if (position !== undefined) {
      const order = (await findTables(ctx.tx, [baseId])).map((table) => table.id)
      order.splice(order.indexOf(id), 1)
      order.splice(position, 0, id)
      for (const [index, tableId] of order.entries()) {
        await ctx.tx.update(dataTables).set({ position: index }).where(eq(dataTables.id, tableId))
      }
    }
    await announce(ctx, { baseId, tableId: id }, 'updated')
    return describeTable(ctx.tx, ctx.principal, id)
  },
})

export const deleteTable = defineOperation({
  name: 'tables.delete',
  summary: 'Bỏ bảng vào thùng rác, khôi phục được trong 30 ngày',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'DELETE', path: '/v1/tables/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const { baseId } = await loadTable(ctx.tx, ctx.principal, id, { need: 'build' })
    await ctx.tx.update(dataTables).set({ deletedAt: new Date() }).where(eq(dataTables.id, id))
    await announce(ctx, { baseId, tableId: id }, 'deleted')
    return OK
  },
})

export const restoreTable = defineOperation({
  name: 'tables.restore',
  summary: 'Lấy bảng ra khỏi thùng rác',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Table,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/tables/:id/restore' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const [row] = await ctx.tx
      .select()
      .from(dataTables)
      .where(and(eq(dataTables.id, id), isNotNull(dataTables.deletedAt)))
    if (!row) throw notFound('bảng trong thùng rác')
    await requireBase(ctx.tx, ctx.principal, row.baseId, 'build')
    await assertTableName(ctx.tx, row.baseId, row.name)
    await ctx.tx.update(dataTables).set({ deletedAt: null }).where(eq(dataTables.id, id))
    await announce(ctx, { baseId: row.baseId, tableId: id }, 'restored')
    return describeTable(ctx.tx, ctx.principal, id)
  },
})
