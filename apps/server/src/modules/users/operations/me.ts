import { Me } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { findActiveUser } from '../users.repo'

export const me = defineOperation({
  name: 'users.me',
  summary: 'Thông tin và quyền của bên đang gọi',
  kind: 'query',
  input: z.object({}),
  output: Me,
  permission: null,
  http: { method: 'GET', path: '/v1/me' },
  mcp: { expose: true },
  handler: async (ctx) => {
    const user = await findActiveUser(ctx.tx, ctx.userId)
    if (!user) throw notFound('người dùng')
    return { ...user, avatar: user.image, permissions: [...ctx.principal.permissions] }
  },
})
