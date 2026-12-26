import {
  Conversation,
  Id,
  MAX_FILES_PER_MESSAGE,
  MAX_MESSAGE_LENGTH,
  Message,
} from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import {
  addMembers,
  appendMessage,
  findMessages,
  getConversation,
  mentionPeople,
  postMessage,
} from '../../chat'
import { readRecord } from '../../records'
import { countComments, findRoom, openRoom } from '../comments.repo'

const One = z.object({ tableId: Id, id: Id.describe('Mã dòng') })
const path = '/v1/tables/:tableId/records/:id/comments'

export const listComments = defineOperation({
  name: 'comments.list',
  summary: 'Đọc bình luận của một dòng, cũ trước mới sau. Dùng beforeSeq để xem phần cũ hơn',
  kind: 'query',
  input: One.extend({
    beforeSeq: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  }),
  output: z.object({ items: z.array(Message), count: z.number().int() }),
  permission: 'data.read',
  http: { method: 'GET', path },
  mcp: { expose: true },
  handler: async ({ tx, principal }, { tableId, id, ...page }) => {
    await readRecord(tx, principal, { tableId, id, format: 'names' })
    const conversationId = await findRoom(tx, { tableId, id })
    if (!conversationId) return { items: [], count: 0 }
    const items = await findMessages(tx, { conversationId, ...page })
    return { items, count: await countComments(tx, conversationId) }
  },
})

export const createComment = defineOperation({
  name: 'comments.create',
  summary:
    'Bình luận vào một dòng. Viết @Tên để gọi người xem được bộ dữ liệu, hoặc giao việc cho bot',
  kind: 'mutation',
  input: One.extend({
    text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    fileIds: z.array(Id).max(MAX_FILES_PER_MESSAGE).default([]),
    replyToId: Id.nullable().default(null).describe('Trích dẫn bình luận này'),
    clientId: z.string().min(1).max(100).optional().describe('Gửi lại cùng mã thì chỉ có một tin'),
  }),
  output: Message,
  permission: 'data.read',
  http: { method: 'POST', path },
  mcp: { expose: true },
  emits: ['message.created'],
  handler: async (ctx, { tableId, id, ...input }) => {
    const { tx, principal } = ctx
    if (principal.kind !== 'bot' && !principal.permissions.has('chat.write')) {
      throw new AppError('forbidden', 'Bạn chưa được nhắn tin')
    }
    const conversationId = await openRoom(tx, principal, { tableId, id })
    if (principal.kind !== 'bot') return postMessage(ctx, { conversationId, ...input })
    // Bot chỉ gọi được người, để hai bot không gọi nhau mãi.
    const mentions = await mentionPeople(tx, conversationId, input.text)
    await addMembers(
      tx,
      conversationId,
      mentions.map((item) => item.id),
      { hidden: true },
    )
    const { message, created } = await appendMessage(tx, {
      conversationId,
      text: input.text,
      clientId: input.clientId,
      mentions,
      sender: { kind: 'agent', id: principal.id, name: principal.name },
    })
    if (created) await ctx.emit('message.created', message)
    return message
  },
})

export const openComments = defineOperation({
  name: 'comments.open',
  summary: 'Mở phần bình luận của một dòng như một cuộc trò chuyện, để nhắn và nghe trực tiếp',
  kind: 'mutation',
  input: One,
  output: Conversation,
  permission: 'data.read',
  http: { method: 'POST', path: `${path}/open` },
  handler: async ({ tx, principal, userId }, target) =>
    getConversation(tx, userId, await openRoom(tx, principal, target)),
})
