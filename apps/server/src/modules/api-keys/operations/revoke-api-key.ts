import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { markRevoked } from '../api-keys.repo'

export const revokeApiKey = defineOperation({
  name: 'apiKeys.revoke',
  summary: 'Thu hồi khóa API, có hiệu lực ngay',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'apiKeys.manage',
  http: { method: 'DELETE', path: '/v1/api-keys/:id' },
  handler: async (ctx, { id }) => {
    if (!(await markRevoked(ctx.tx, id))) throw notFound('khóa API')
    return OK
  },
})
