import { Colleague } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findPeople } from '../users.repo'

export const listPeople = defineOperation({
  name: 'users.list',
  summary: 'Những người đang dùng Simple trong công ty',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Colleague) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/users' },
  mcp: { expose: true },
  handler: async (ctx) => ({ items: await findPeople(ctx.tx) }),
})
