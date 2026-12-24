import { BotChat, Id, MAX_FILES_PER_MESSAGE, Message } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { appendMessage, mentionPeople } from '../../chat'
import { findThreadRoot, getEnabledAgent, resolveChat } from '../bot-api.repo'

/** Hai thao tác nội bộ, chỉ route `/bot<mã>` gọi được sau khi đã kiểm tra mã. */

const chatId = z.string().trim().min(1).max(320)

export const openBotChat = defineOperation({
  name: 'botApi.openChat',
  summary: 'Tìm nơi nhận trước khi cất file',
  kind: 'mutation',
  input: z.object({ chatId }),
  output: z.object({ conversationId: Id }),
  permission: 'chat.write',
  handler: async (ctx, input) =>
    resolveChat(ctx.tx, await getEnabledAgent(ctx.tx, ctx.principal.id), input.chatId),
})

export const postBotMessage = defineOperation({
  name: 'botApi.sendMessage',
  summary: 'Phần mềm khác nhắn tin dưới tên bot',
  kind: 'mutation',
  input: z.object({
    chatId,
    text: z.string(),
    threadRef: z.string().optional(),
    fileIds: z.array(Id).max(MAX_FILES_PER_MESSAGE).default([]),
  }),
  output: z.object({ message: Message, chat: BotChat, threadSeq: z.number().nullable() }),
  permission: 'chat.write',
  emits: ['message.created'],
  handler: async (ctx, input) => {
    const { tx } = ctx
    const agent = await getEnabledAgent(tx, ctx.principal.id)
    const chat = await resolveChat(tx, agent, input.chatId)
    const { conversationId } = chat
    // Cuộc nhắn riêng không chia chủ đề.
    const root =
      chat.kind === 'channel' && input.threadRef
        ? await findThreadRoot(tx, conversationId, input.threadRef)
        : undefined
    const { message } = await appendMessage(tx, {
      conversationId,
      sender: { kind: 'agent', id: agent.id, name: agent.name },
      text: input.text,
      fileIds: input.fileIds,
      threadId: root?.id ?? null,
      mentions: chat.kind === 'channel' ? await mentionPeople(tx, conversationId, input.text) : [],
    })
    await ctx.emit('message.created', message)
    return { message, chat, threadSeq: root?.seq ?? null }
  },
})
