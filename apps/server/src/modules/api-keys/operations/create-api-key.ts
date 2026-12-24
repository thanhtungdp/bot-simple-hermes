import { ApiKey, Permission } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { issueApiKey } from '../api-keys.repo'

const DAY = 86_400_000

export const createApiKey = defineOperation({
  name: 'apiKeys.create',
  summary: 'Tạo khóa API cho một ứng dụng. Khóa đầy đủ chỉ hiện một lần',
  kind: 'mutation',
  input: z.object({
    name: z.string().trim().min(1).max(80),
    permissions: z.array(Permission).min(1),
    expiresInDays: z.number().int().min(1).max(3650).optional(),
  }),
  output: z.object({ key: ApiKey, token: z.string() }),
  permission: 'apiKeys.manage',
  http: { method: 'POST', path: '/v1/api-keys' },
  secretOutput: true,
  handler: async (ctx, input) => {
    const missing = input.permissions.filter((p) => !ctx.principal.permissions.has(p))
    if (missing.length > 0) {
      throw new AppError('forbidden', `Không thể cấp quyền mình không có: ${missing.join(', ')}`)
    }
    return issueApiKey(ctx.tx, {
      userId: ctx.userId,
      name: input.name,
      permissions: [...new Set(input.permissions)],
      expiresAt: input.expiresInDays ? new Date(Date.now() + input.expiresInDays * DAY) : undefined,
    })
  },
})
