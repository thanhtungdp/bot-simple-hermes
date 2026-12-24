import { Account, Id } from '@simple/contracts'
import { permissionGroupMembers } from '@simple/db'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { findManaged, getAccount } from '../../users'
import { assertCanHandOut, getGroup, refreshAccess } from '../groups.repo'

const MAX_GROUPS = 50

export const setAccountGroups = defineOperation({
  name: 'groups.setForAccount',
  summary: 'Chọn các nhóm quyền của một người, thay toàn bộ danh sách cũ',
  kind: 'mutation',
  input: z.object({ id: Id, groupIds: z.array(Id).max(MAX_GROUPS) }),
  output: Account,
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/groups' },
  handler: async (ctx, { id, groupIds }) => {
    const { tx } = ctx
    await findManaged(ctx, id)
    const now = (await getAccount(ctx, id)).groupIds
    const added = groupIds.filter((groupId) => !now.includes(groupId))
    const removed = now.filter((groupId) => !groupIds.includes(groupId))
    // Thêm vào hay đưa ra khỏi một nhóm mạnh hơn mình đều không được.
    for (const groupId of [...new Set([...added, ...removed])].sort()) {
      const group = await getGroup(tx, groupId)
      if (group.isDefault) throw new AppError('bad_request', 'Ai cũng đã ở trong nhóm mặc định')
      await assertCanHandOut(ctx, group)
    }
    if (removed.length > 0) {
      await tx
        .delete(permissionGroupMembers)
        .where(
          and(
            eq(permissionGroupMembers.userId, id),
            inArray(permissionGroupMembers.groupId, removed),
          ),
        )
    }
    if (added.length > 0) {
      await tx
        .insert(permissionGroupMembers)
        .values(added.map((groupId) => ({ groupId, userId: id })))
        .onConflictDoNothing()
    }
    await refreshAccess(tx, [id])
    return getAccount(ctx, id)
  },
})
