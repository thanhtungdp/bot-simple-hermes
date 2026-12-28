import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { hangUp } from '../lines'
import { redeemCode } from '../machines.repo'

/** Thao tác nội bộ, chỉ route `/connect/pair` gọi. Mã dùng một lần chính là quyền. */
export const pairMachine = defineOperation({
  name: 'machines.pair',
  summary: 'Máy đổi mã dùng một lần lấy khóa riêng của nó',
  kind: 'mutation',
  input: z.object({
    code: z.string().min(8).max(100),
    hostname: z.string().max(200),
    platform: z.string().max(40),
  }),
  output: z.object({ token: z.string(), name: z.string() }),
  permission: null,
  secretOutput: true,
  handler: async (ctx, input) => {
    const { row, token } = await redeemCode(ctx.tx, input)
    hangUp(row.id)
    return { token, name: row.name }
  },
})
