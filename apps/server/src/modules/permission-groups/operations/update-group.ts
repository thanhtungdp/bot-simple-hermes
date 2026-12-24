import { Id, OK, Ok } from '@simple/contracts'
import { permissionGroups } from '@simple/db'
import { and, eq, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { GroupFields } from '../group-fields'
import { assertCanHandOut, getGroup, peopleOf, refreshAccess } from '../groups.repo'

export const updateGroup = defineOperation({
  name: 'groups.update',
  summary: 'Sửa nhóm quyền. Có hiệu lực ngay với mọi người trong nhóm',
  kind: 'mutation',
  input: z.object({ id: Id, ...z.object(GroupFields).partial().shape }),
  output: Ok,
  permission: 'users.manage',
  http: { method: 'PATCH', path: '/v1/permission-groups/:id' },
  handler: async (ctx, { id, ...change }) => {
    const group = await getGroup(ctx.tx, id)
    // Nhóm mạnh hơn mình thì không được đụng tới, kể cả để bớt quyền.
    await assertCanHandOut(ctx, group)
    await assertCanHandOut(ctx, { ...group, ...change })
    if (change.name) {
      const [taken] = await ctx.tx
        .select({ id: permissionGroups.id })
        .from(permissionGroups)
        .where(
          and(
            ne(permissionGroups.id, id),
            sql`lower(${permissionGroups.name}) = lower(${change.name})`,
          ),
        )
      if (taken) throw new AppError('conflict', 'Đã có nhóm quyền tên này')
    }
    await ctx.tx.update(permissionGroups).set(change).where(eq(permissionGroups.id, id))
    await refreshAccess(ctx.tx, await peopleOf(ctx.tx, group))
    return OK
  },
})
