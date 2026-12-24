import { Id, OK, Ok } from '@simple/contracts'
import { permissionGroupMembers } from '@simple/db'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { findManaged } from '../../users'
import { assertCanHandOut, getGroup, peopleOf, refreshAccess } from '../groups.repo'

const MAX_PEOPLE = 1000

export const setGroupMembers = defineOperation({
  name: 'groups.setMembers',
  summary: 'Chọn những người trong một nhóm quyền, thay toàn bộ danh sách cũ',
  kind: 'mutation',
  input: z.object({ id: Id, userIds: z.array(Id).max(MAX_PEOPLE) }),
  output: Ok,
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/permission-groups/:id/members' },
  handler: async (ctx, { id, userIds }) => {
    const { tx } = ctx
    const group = await getGroup(tx, id)
    if (group.isDefault) throw new AppError('bad_request', 'Ai cũng đã ở trong nhóm mặc định')
    await assertCanHandOut(ctx, group)
    const now = await peopleOf(tx, group)
    const added = [...new Set(userIds)].filter((userId) => !now.includes(userId))
    const removed = now.filter((userId) => !userIds.includes(userId))
    const changed = [...added, ...removed].sort()
    for (const userId of changed) await findManaged(ctx, userId)
    if (removed.length > 0) {
      await tx
        .delete(permissionGroupMembers)
        .where(
          and(
            eq(permissionGroupMembers.groupId, id),
            inArray(permissionGroupMembers.userId, removed),
          ),
        )
    }
    if (added.length > 0) {
      await tx
        .insert(permissionGroupMembers)
        .values(added.map((userId) => ({ groupId: id, userId })))
        .onConflictDoNothing()
    }
    await refreshAccess(tx, changed)
    return OK
  },
})
