import { GrantableRole } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { insertInvite } from '../invites.repo'
import { assertCanGrant } from '../manage'

export const invite = defineOperation({
  name: 'users.invite',
  summary: 'Tạo link mời, dùng một lần trong 7 ngày. Link chỉ hiện một lần',
  kind: 'mutation',
  input: z.object({ label: z.string().trim().max(80).default(''), role: GrantableRole }),
  output: z.object({ url: z.string() }),
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/invites' },
  secretOutput: true,
  handler: async (ctx, input) => {
    await assertCanGrant(ctx, input.role)
    const token = await insertInvite(ctx.tx, { ...input, invitedBy: ctx.userId })
    // Đặt sau dấu # để mã không lọt vào log của máy chủ web.
    return { url: new URL(`/join#${token}`, ctx.services.config.PUBLIC_URL).href }
  },
})
