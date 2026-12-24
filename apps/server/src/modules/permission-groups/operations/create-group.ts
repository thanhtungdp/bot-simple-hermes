import { Id } from '@simple/contracts'
import { permissionGroups } from '@simple/db'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { GroupFields } from '../group-fields'
import { assertCanHandOut } from '../groups.repo'

export const createGroup = defineOperation({
  name: 'groups.create',
  summary: 'Tạo nhóm quyền',
  kind: 'mutation',
  input: z.object(GroupFields),
  output: z.object({ id: Id }),
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/permission-groups' },
  handler: async (ctx, input) => {
    await assertCanHandOut(ctx, input)
    const [row] = await ctx.tx
      .insert(permissionGroups)
      .values(input)
      .onConflictDoNothing()
      .returning({ id: permissionGroups.id })
    if (!row) throw new AppError('conflict', 'Đã có nhóm quyền tên này')
    return row
  },
})
