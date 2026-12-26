import type { Message } from '@simple/contracts'
import { AppError } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { assertMember } from '../../platform/membership'
import { assertThread, resolveMentions } from './channel.repo'
import { appendMessage } from './chat.repo'
import { assertQuotable } from './quotes.repo'
import { resolveTopic } from './topics.repo'

export interface Post {
  conversationId: string
  text: string
  fileIds?: string[]
  threadId?: string | null
  topicId?: string | null
  replyToId?: string | null
  spoken?: boolean
  clientId?: string | undefined
}

/** Người đang gọi nhắn vào một nơi mình ở trong. */
export async function postMessage(ctx: OperationContext, input: Post): Promise<Message> {
  const { conversationId, threadId = null, replyToId = null, fileIds = [] } = input
  if (!input.text && fileIds.length === 0) {
    throw new AppError('bad_request', 'Tin nhắn cần có chữ hoặc file')
  }
  await assertMember(ctx.tx, conversationId, ctx.userId)
  const wanted = threadId
    ? await assertThread(ctx.tx, conversationId, threadId)
    : (input.topicId ?? null)
  const topicId = await resolveTopic(ctx, conversationId, wanted)
  if (replyToId) await assertQuotable(ctx.tx, conversationId, replyToId)
  const mentions = await resolveMentions(ctx.tx, { ...input, userId: ctx.userId })
  const { message, created } = await appendMessage(ctx.tx, {
    ...input,
    fileIds,
    threadId,
    replyToId,
    topicId,
    mentions,
    sender: { kind: 'user', id: ctx.userId, name: ctx.principal.name },
  })
  if (created) await ctx.emit('message.created', message)
  return message
}
