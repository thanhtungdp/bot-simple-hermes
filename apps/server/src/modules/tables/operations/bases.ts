import { Base, Id, OK, Ok } from '@simple/contracts'
import { dataBases, type Tx } from '@simple/db'
import { and, eq, isNotNull } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import type { Principal } from '../../../kernel/principal'
import { reachableBases, requireBase } from '../access'
import { announce } from '../announce'
import { describeBases } from '../describe'

const Name = z.string().trim().min(1).max(80)

export const showBase = async (tx: Tx, principal: Principal, id: string) => {
  const [base] = await describeBases(tx, await reachableBases(tx, principal, id))
  if (!base) throw notFound('bộ dữ liệu')
  return base
}

export async function insertBase(ctx: OperationContext, name: string) {
  const [row] = await ctx.tx
    .insert(dataBases)
    .values({ name, createdBy: ctx.userId })
    .returning({ id: dataBases.id })
  if (!row) throw new Error('Không tạo được bộ dữ liệu')
  await announce(ctx, { baseId: row.id }, 'created')
  return row.id
}

export const createBase = defineOperation({
  name: 'bases.create',
  summary: 'Tạo bộ dữ liệu để chứa các bảng liên quan. Lúc đầu chỉ người tạo và quản trị thấy',
  kind: 'mutation',
  input: z.object({ name: Name }),
  output: Base,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/bases' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { name }) => {
    const id = await insertBase(ctx, name)
    return showBase(ctx.tx, ctx.principal, id)
  },
})

export const updateBase = defineOperation({
  name: 'bases.update',
  summary: 'Đổi tên bộ dữ liệu',
  kind: 'mutation',
  input: z.object({ id: Id, name: Name }),
  output: Base,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/bases/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id, name }) => {
    await requireBase(ctx.tx, ctx.principal, id, 'edit')
    await ctx.tx.update(dataBases).set({ name }).where(eq(dataBases.id, id))
    await announce(ctx, { baseId: id }, 'updated')
    return showBase(ctx.tx, ctx.principal, id)
  },
})

export const deleteBase = defineOperation({
  name: 'bases.delete',
  summary: 'Bỏ bộ dữ liệu cùng mọi bảng vào thùng rác, khôi phục được trong 30 ngày',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'data.build',
  http: { method: 'DELETE', path: '/v1/bases/:id' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    await requireBase(ctx.tx, ctx.principal, id, 'edit')
    await ctx.tx.update(dataBases).set({ deletedAt: new Date() }).where(eq(dataBases.id, id))
    await announce(ctx, { baseId: id }, 'deleted')
    return OK
  },
})

export const restoreBase = defineOperation({
  name: 'bases.restore',
  summary: 'Lấy bộ dữ liệu ra khỏi thùng rác',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Base,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/bases/:id/restore' },
  mcp: { expose: true },
  emits: ['table.changed'],
  handler: async (ctx, { id }) => {
    const [row] = await ctx.tx
      .update(dataBases)
      .set({ deletedAt: null })
      .where(and(eq(dataBases.id, id), isNotNull(dataBases.deletedAt)))
      .returning()
    if (!row) throw notFound('bộ dữ liệu trong thùng rác')
    // Quyền chỉ tính được sau khi khôi phục. Không đủ quyền thì cả giao dịch bị hủy.
    const base = await requireBase(ctx.tx, ctx.principal, id, 'edit').catch((error) => {
      throw error instanceof AppError ? notFound('bộ dữ liệu trong thùng rác') : error
    })
    await announce(ctx, { baseId: base.id }, 'restored')
    return showBase(ctx.tx, ctx.principal, id)
  },
})
