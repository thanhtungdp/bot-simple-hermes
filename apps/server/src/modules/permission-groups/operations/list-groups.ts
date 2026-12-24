import { PermissionGroup } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findGroups } from '../groups.repo'

export const listGroups = defineOperation({
  name: 'groups.list',
  summary: 'Các nhóm quyền và người trong từng nhóm. Nhóm mặc định đứng đầu',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(PermissionGroup) }),
  permission: 'users.manage',
  http: { method: 'GET', path: '/v1/permission-groups' },
  handler: async ({ tx }) => ({ items: await findGroups(tx) }),
})
