import { BaseSharing, type DataLevel, Id, Share, View } from '@simple/contracts'
import {
  dataBaseGroups,
  dataTableRules,
  dataTables,
  dataViewGroups,
  dataViews,
  permissionGroupMembers,
  permissionGroups,
  type Tx,
  users,
} from '@simple/db'
import { and, eq, inArray, isNull, ne } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { type BaseRow, requireBase } from '../access'
import { announce } from '../announce'
import { viewsFor } from '../audience'
import { dropStrayRules } from '../limits'
import { loadTable } from '../tables.repo'
import { viewFor } from '../view-config'
import { readAccess } from './access'

/** Nhóm riêng của một người, chưa có thì tạo. */
async function groupFor(tx: Tx, base: Pick<BaseRow, 'createdBy'>, userId: string) {
  const [user] = await tx
    .select({ role: users.role })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.disabledAt)))
  if (!user) throw notFound('người dùng')
  if (user.role !== 'member' || base.createdBy === userId) {
    throw new AppError('bad_request', 'Người này luôn thấy và sửa được mọi bảng trong bộ')
  }
  await tx
    .insert(permissionGroups)
    .values({ name: `person:${userId}`, permissions: [], personId: userId })
    .onConflictDoNothing()
  const [group] = await tx
    .select({ id: permissionGroups.id })
    .from(permissionGroups)
    .where(eq(permissionGroups.personId, userId))
  if (!group) throw new Error('Không tạo được nhóm riêng')
  await tx
    .insert(permissionGroupMembers)
    .values({ groupId: group.id, userId })
    .onConflictDoNothing()
  return group.id
}

/** Đặt mức ở một bảng. Nhóm chưa vào bộ thì chỉ thấy đúng bảng này. */
async function shareTable(
  tx: Tx,
  { baseId, tableId, groupId }: { baseId: string; tableId: string; groupId: string },
  level: DataLevel | 'none',
) {
  await dropStrayRules(tx, baseId)
  const grant = and(eq(dataBaseGroups.baseId, baseId), eq(dataBaseGroups.groupId, groupId))
  await tx.insert(dataBaseGroups).values({ baseId, groupId, level: 'none' }).onConflictDoNothing()
  const [held] = await tx.select().from(dataBaseGroups).where(grant).for('update')
  await tx
    .delete(dataTableRules)
    .where(and(eq(dataTableRules.tableId, tableId), eq(dataTableRules.groupId, groupId)))
  // Trùng mức chung thì không cần mức riêng, để sau này đổi mức chung là bảng này đổi theo.
  if (held?.level !== level) await tx.insert(dataTableRules).values({ tableId, groupId, level })
  if (held?.level !== 'none') return
  const [left] = await tx
    .select({ id: dataTables.id })
    .from(dataTableRules)
    .innerJoin(dataTables, eq(dataTables.id, dataTableRules.tableId))
    .where(
      and(
        eq(dataTables.baseId, baseId),
        eq(dataTableRules.groupId, groupId),
        ne(dataTableRules.level, 'none'),
      ),
    )
    .limit(1)
  if (!left) await tx.delete(dataBaseGroups).where(grant)
}

export const shareBase = defineOperation({
  name: 'bases.share',
  summary:
    'Chia sẻ cả bộ dữ liệu, hoặc chỉ một bảng, cho một nhóm quyền hay một người. Người được chia sẻ ' +
    'một bảng thì không biết là có các bảng khác',
  kind: 'mutation',
  input: Share.extend({ id: Id }),
  output: BaseSharing,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/bases/:id/share' },
  emits: ['table.changed'],
  handler: async (ctx, { id: baseId, groupId: given, userId, tableId, level }) => {
    const { tx } = ctx
    const base = await requireBase(tx, ctx.principal, baseId, 'build')
    if (Boolean(given) === Boolean(userId)) {
      throw new AppError('bad_request', 'Chọn một nhóm hoặc một người')
    }
    const groupId = userId ? await groupFor(tx, base, userId) : (given ?? '')
    const [group] = await tx
      .select({ id: permissionGroups.id })
      .from(permissionGroups)
      .where(eq(permissionGroups.id, groupId))
    if (!group) throw notFound('nhóm quyền')
    if (tableId) {
      if (level === 'some') throw new AppError('bad_request', 'Mức này chỉ dùng cho cả bộ dữ liệu')
      const table = await loadTable(tx, ctx.principal, tableId)
      if (table.baseId !== baseId) throw notFound('bảng')
      await shareTable(tx, { baseId, tableId, groupId }, level)
    } else if (level === 'none') {
      await tx
        .delete(dataBaseGroups)
        .where(and(eq(dataBaseGroups.baseId, baseId), eq(dataBaseGroups.groupId, groupId)))
      await dropStrayRules(tx, baseId)
    } else {
      const held = level === 'some' ? 'none' : level
      await tx
        .insert(dataBaseGroups)
        .values({ baseId, groupId, level: held })
        .onConflictDoUpdate({
          target: [dataBaseGroups.baseId, dataBaseGroups.groupId],
          set: { level: held },
        })
    }
    await announce(ctx, { baseId, ...(tableId && { tableId }) }, 'updated')
    return readAccess(tx, baseId)
  },
})

export const setViewAudience = defineOperation({
  name: 'views.setAudience',
  summary:
    'Chọn những nhóm và những người được thấy một cách xem, hoặc mở lại cho mọi người. Cách xem đang giới hạn thì chỉ ' +
    'người dựng bảng sửa được. Muốn chặn hẳn các dòng khác thì đặt thêm quy tắc xem dòng',
  kind: 'mutation',
  input: z.object({
    id: Id,
    limited: z.boolean(),
    groupIds: z.array(Id).max(200).default([]),
    userIds: z.array(Id).max(200).default([]),
  }),
  output: View,
  permission: 'data.build',
  http: { method: 'PATCH', path: '/v1/views/:id/audience' },
  emits: ['table.changed'],
  handler: async (ctx, { id, limited, groupIds, userIds }) => {
    const { tx } = ctx
    const [row] = await tx.select().from(dataViews).where(eq(dataViews.id, id)).for('update')
    if (!row) throw notFound('cách xem')
    const table = await loadTable(tx, ctx.principal, row.tableId, { need: 'build' })
    const base = await requireBase(tx, ctx.principal, table.baseId, 'read')
    const wanted = new Set(limited ? groupIds : [])
    for (const userId of limited ? new Set(userIds) : []) {
      wanted.add(await groupFor(tx, base, userId))
    }
    const known = await tx
      .select({ id: permissionGroups.id })
      .from(permissionGroups)
      .where(inArray(permissionGroups.id, [...wanted]))
    if (known.length !== wanted.size) throw notFound('nhóm quyền')
    await tx.update(dataViews).set({ limited }).where(eq(dataViews.id, id))
    await tx.delete(dataViewGroups).where(eq(dataViewGroups.viewId, id))
    if (wanted.size > 0) {
      await tx
        .insert(dataViewGroups)
        .values([...wanted].map((groupId) => ({ viewId: id, groupId })))
    }
    await announce(ctx, { baseId: table.baseId, tableId: table.id }, 'updated')
    const view = (await viewsFor(tx, ctx.principal, table)).find((item) => item.id === id)
    if (!view) throw notFound('cách xem')
    return viewFor(table, view)
  },
})
