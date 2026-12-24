import { ApiKey } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findApiKeys } from '../api-keys.repo'

export const listApiKeys = defineOperation({
  name: 'apiKeys.list',
  summary: 'Danh sách khóa API',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(ApiKey) }),
  permission: 'apiKeys.manage',
  http: { method: 'GET', path: '/v1/api-keys' },
  handler: async (ctx) => ({ items: await findApiKeys(ctx.tx) }),
})
