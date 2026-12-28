import type { Message } from '@simple/contracts'
import { agentRuns, conversations, messages, type Tx } from '@simple/db'
import { and, eq, isNull, or } from 'drizzle-orm'
import { usableAgents } from '../../../platform/agent-access'
import { agentsHere } from '../../chat'

/**
 * Cả chủ đề hoặc cả topic chỉ có một người nói chuyện với một bot thì tin tiếp theo không cần @ nữa.
 */
async function onlyBotOf(tx: Tx, message: Message): Promise<string[]> {
  const { threadId, topicId } = message
  if (!threadId && !topicId) return []
  const here = threadId
    ? or(eq(messages.id, threadId), eq(messages.threadId, threadId))
    : and(eq(messages.topicId, topicId ?? ''), isNull(messages.threadId))
  const people = await tx
    .selectDistinct({ id: messages.senderId })
    .from(messages)
    .where(and(here, eq(messages.senderKind, 'user')))
  if (people.some(({ id }) => id !== message.sender.id)) return []
  const bots = await tx
    .selectDistinct({ id: agentRuns.agentId })
    .from(agentRuns)
    .innerJoin(messages, eq(messages.id, agentRuns.triggerMessageId))
    .where(threadId ? eq(agentRuns.threadId, threadId) : and(here, isNull(agentRuns.threadId)))
  return bots.length === 1 ? bots.map(({ id }) => id) : []
}

/** Người chuyển tiếp có gửi kèm lời nhắn. Lời nhắn đó giao việc, nên tin được chuyển thì chưa. */
async function hasNote(tx: Tx, { id, sender, forwardedFrom }: Message) {
  if (!forwardedFrom || !sender.id) return false
  const [note] = await tx
    .select({ id: messages.id })
    .from(messages)
    .where(and(eq(messages.replyToId, id), eq(messages.senderId, sender.id)))
    .limit(1)
  return note !== undefined
}

/** Những bot phải làm việc với tin này, và chủ đề mà chúng trả lời vào. */
export async function findTargets(tx: Tx, message: Message) {
  const [conversation] = await tx
    .select()
    .from(conversations)
    .where(eq(conversations.id, message.conversationId))
  if (!conversation || (await hasNote(tx, message))) return { bots: [], threadId: null }

  let wanted: string[]
  let threadId: string | null = null
  if (conversation.kind === 'direct') {
    wanted = conversation.agentId ? [conversation.agentId] : []
    threadId = message.threadId
  } else {
    // Bot trả lời trong chủ đề, để luồng chính của kênh vẫn là chỗ mọi người nói chuyện. Trong topic
    // thì trả lời thẳng, vì topic đã là một chỗ riêng cho việc đó.
    // Bình luận của một dòng cũng vậy.
    const own = message.topicId || conversation.recordId
    threadId = message.threadId ?? (own ? null : message.id)
    const called = message.mentions.filter(({ kind }) => kind === 'agent').map(({ id }) => id)
    const quoted = message.replyTo?.sender
    if (called.length > 0 || message.mentions.length > 0) wanted = called
    // Trích dẫn tin của bot tức là đang nói với bot đó.
    else if (quoted) wanted = quoted.kind === 'agent' && quoted.id ? [quoted.id] : []
    else wanted = await onlyBotOf(tx, message)
    const present = await agentsHere(tx, conversation.id)
    wanted = wanted.filter((id) => present.some((agent) => agent.id === id))
  }
  if (wanted.length === 0 || !message.sender.id) return { bots: [], threadId }
  const usable = await usableAgents(tx, message.sender.id)
  return { bots: usable.filter(({ id }) => wanted.includes(id)), threadId }
}
