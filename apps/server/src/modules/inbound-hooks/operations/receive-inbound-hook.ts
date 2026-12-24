import { Message, MessageText } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { appendMessage } from '../../chat'
import { findActiveHook } from '../inbound-hooks.repo'

/** Thao tác nội bộ, chỉ route `/hooks/in/:token` gọi được sau khi đã kiểm tra mã. */
export const receiveInboundHook = defineOperation({
  name: 'inboundHooks.receive',
  summary: 'Nhận tin từ phần mềm khác',
  kind: 'mutation',
  input: z.object({ text: MessageText }),
  output: Message,
  permission: 'chat.write',
  emits: ['message.created'],
  handler: async (ctx, { text }) => {
    const hook = await findActiveHook(ctx.tx, { id: ctx.principal.id })
    if (!hook) throw notFound('link nhận webhook')
    const { message } = await appendMessage(ctx.tx, {
      conversationId: hook.conversationId,
      sender: { kind: 'webhook', id: hook.id, name: hook.name },
      text,
    })
    await ctx.emit('message.created', message)
    return message
  },
})
