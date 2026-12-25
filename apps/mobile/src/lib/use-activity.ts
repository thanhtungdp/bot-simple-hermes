import type { Place } from '@simple/chat-core'
import type { AgentLook, Run } from '@simple/contracts'
import { useChat } from '../state/chat'
import { useLocale } from '../state/locale'

type Scope = Pick<Place, 'conversationId'> & Partial<Place>

/** Ai đang gõ, bot nào đang trả lời ở nơi này. Trả về chuỗi nên không đổi thì không vẽ lại. */
export function useActivity({ conversationId, threadId, topicId }: Scope): string | null {
  const { t } = useLocale()
  const found = useChat((state) => {
    const here = (item: { threadId: string | null; topicId?: string | null }) =>
      threadId
        ? item.threadId === threadId
        : topicId === undefined || (item.topicId ?? null) === topicId
    const people = state.typing
      .filter((item) => item.conversationId === conversationId && here(item))
      .map(({ user }) => user.name)
    const working = (state.runs[conversationId] ?? []).filter(
      (run: Run) => (run.status === 'queued' || run.status === 'running') && here(run),
    )
    if (working.length === 0) return people.length > 0 ? `t${people.join(', ')}` : ''
    const room = state.conversations.find(({ id }) => id === conversationId)
    const bots = (room?.agents ?? [])
      .filter(({ id }) => working.some(({ agentId }) => agentId === id))
      .map(({ name }) => name)
    return bots.length > 0 ? `r${[...people, ...bots].join(', ')}` : ''
  })
  if (!found) return null
  const names = found.slice(1)
  return t(found.startsWith('r') ? 'activity.replying' : 'activity.typing', { names })
}

/** Hình của bot. Bot đã rời kênh vẫn tìm được trong danh sách chung. */
export const useAgentLook = (conversationId: string, agentId: string | null): AgentLook | null =>
  useChat((state) => {
    if (!agentId) return null
    const here = state.conversations.find((item) => item.id === conversationId)
    const find = (list: AgentLook[] | undefined) => list?.find((item) => item.id === agentId)
    return find(state.agents) ?? find(here?.agents) ?? null
  })
