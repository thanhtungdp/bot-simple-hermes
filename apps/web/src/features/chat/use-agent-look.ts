import { findRoom } from '@simple/chat-core'
import type { AgentLook } from '@simple/contracts'
import { useChat } from '../../app/chat-provider'

/** Hình của bot. Bot đã rời kênh vẫn tìm được trong danh sách chung. */
export const useAgentLook = (conversationId: string, agentId: string | null): AgentLook | null =>
  useChat((state) => {
    if (!agentId) return null
    const here = findRoom(state, conversationId)
    const find = (list: AgentLook[] | undefined) => list?.find((item) => item.id === agentId)
    return find(state.agents) ?? find(here?.agents) ?? null
  })
