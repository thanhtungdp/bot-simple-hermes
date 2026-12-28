import { chatRuns, findRoom, isWorking } from '@simple/chat-core'
import type { Run } from '@simple/contracts'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'

const NO_RUNS: Run[] = []

interface Scope {
  conversationId: string
  /** Chỉ một luồng trả lời. */
  threadId?: string
  /** Chỉ một topic, kể cả các luồng trong đó. `null` là topic chung, bỏ trống là cả phần Nhắn tin. */
  topicId?: string | null | undefined
}

/** Ai đang gõ, bot nào đang trả lời ở nơi này. Rỗng khi không có ai. */
export function useActivity({ conversationId, threadId, topicId }: Scope): string | null {
  const { t } = useLocale()
  const typing = useChat((state) => state.typing)
  const runs = useChat((state) => state.runs[conversationId]) ?? NO_RUNS
  const room = useChat((state) => findRoom(state, conversationId))
  const here = (item: { threadId: string | null; topicId?: string | null }) =>
    threadId
      ? item.threadId === threadId
      : topicId === undefined || (item.topicId ?? null) === topicId

  const people = typing
    .filter((item) => item.conversationId === conversationId && here(item))
    .map(({ user }) => user.name)
  const scoped = threadId || topicId !== undefined ? runs : chatRuns(room, runs)
  const working = new Set(
    scoped.filter((run) => isWorking(run) && here(run)).map(({ agentId }) => agentId),
  )
  const bots = (room?.agents ?? []).flatMap(({ id, name }) => (working.has(id) ? name : []))
  if (bots.length > 0) return t('activity.replying', { names: [...people, ...bots].join(', ') })
  return people.length > 0 ? t('activity.typing', { names: people.join(', ') }) : null
}
