import type { Message } from '@simple/contracts'
import { agentRuns, conversations, messages, type Tx } from '@simple/db'
import { and, eq, or } from 'drizzle-orm'
import { usableAgents } from '../../../platform/agent-access'
import { agentsOfChannels } from '../../chat'

/** Cả chủ đề chỉ có một người nói chuyện với một bot thì tin tiếp theo không cần @ nữa. */
async function onlyBotOf(tx: Tx, message: Message, threadId: string): Promise<string[]> {
  const people = await tx
    .selectDistinct({ id: messages.senderId })
    .from(messages)
    .where(
      and(
        or(eq(messages.id, threadId), eq(messages.threadId, threadId)),
        eq(messages.senderKind, 'user'),
      ),
    )
  if (people.some(({ id }) => id !== message.sender.id)) return []
  const bots = await tx
    .selectDistinct({ id: agentRuns.agentId })
    .from(agentRuns)
    .where(eq(agentRuns.threadId, threadId))
  return bots.length === 1 ? bots.map(({ id }) => id) : []
}

/** Những bot phải làm việc với tin này, và chủ đề mà chúng trả lời vào. */
export async function findTargets(tx: Tx, message: Message) {
  const [conversation] = await tx
    .select()
    .from(conversations)
    .where(eq(conversations.id, message.conversationId))
  if (!conversation) return { agentIds: [], threadId: null }

  let wanted: string[]
  let threadId: string | null = null
  if (conversation.kind === 'direct') wanted = conversation.agentId ? [conversation.agentId] : []
  else {
    // Bot trả lời trong chủ đề, để luồng chính của kênh vẫn là chỗ mọi người nói chuyện.
    threadId = message.threadId ?? message.id
    const called = message.mentions.filter(({ kind }) => kind === 'agent').map(({ id }) => id)
    wanted =
      called.length === 0 && message.mentions.length === 0 && message.threadId
        ? await onlyBotOf(tx, message, message.threadId)
        : called
    const present = (await agentsOfChannels(tx, [conversation.id])).get(conversation.id) ?? []
    wanted = wanted.filter((id) => present.some((agent) => agent.id === id))
  }
  if (wanted.length === 0 || !message.sender.id) return { agentIds: [], threadId }
  const usable = await usableAgents(tx, message.sender.id)
  return { agentIds: usable.map(({ id }) => id).filter((id) => wanted.includes(id)), threadId }
}
