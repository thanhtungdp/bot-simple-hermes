import { Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { hangUp } from '../lines'
import { revokeMachine } from '../machines.repo'

export const disconnectMachine = defineOperation({
  name: 'machines.disconnect',
  summary: 'Ngắt máy ngay và hủy khóa của nó. Máy không còn bot nào dùng thì xóa khỏi danh sách',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: z.object({ removed: z.boolean() }),
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/machines/:id/disconnect' },
  handler: async (ctx, { id }) => {
    const result = await revokeMachine(ctx.tx, id)
    hangUp(id)
    return result
  },
})
