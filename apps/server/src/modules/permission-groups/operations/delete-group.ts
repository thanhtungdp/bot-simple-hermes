import { Id, OK, Ok } from '@simple/contracts'
import { permissionGroups } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertCanHandOut, getGroup, peopleOf, refreshAccess } from '../groups.repo'

export const deleteGroup = defineOperation({
  name: 'groups.delete',
  summary: 'Xóa nhóm quyền. Người trong nhóm mất ngay những quyền chỉ có nhờ nhóm này',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'users.manage',
  http: { method: 'DELETE', path: '/v1/permission-groups/:id' },
  handler: async (ctx, { id }) => {
    const group = await getGroup(ctx.tx, id)
    if (group.isDefault) throw new AppError('bad_request', 'Không xóa được nhóm mặc định')
    await assertCanHandOut(ctx, group)
    const people = await peopleOf(ctx.tx, group)
    await ctx.tx.delete(permissionGroups).where(eq(permissionGroups.id, id))
    await refreshAccess(ctx.tx, people)
    return OK
  },
})
