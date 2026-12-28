import { sideOf, topicAt, workBots, workMode } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { useMemo } from 'react'
import { useStore } from 'zustand'
import { useChat } from '../../state/chat'

/** Đang ở chế độ làm việc hay Nhắn tin. */
export const useWorking = () => useStore(workMode, ({ on }) => on)

/** Nơi này có hiện kiểu làm việc không. Nhóm và người vẫn hiện như Nhắn tin. */
export function useWorkRoom(conversation: Conversation, topicId: string | null) {
  const on = useWorking()
  const side = sideOf(conversation, topicAt(conversation, topicId))
  return conversation.agent !== null && (side ? side === 'work' : on)
}

/** Mọi bot người này dùng được, cùng các thread của mình với nó. */
export function useBots() {
  const conversations = useChat((state) => state.conversations)
  const agents = useChat((state) => state.agents)
  const runs = useChat((state) => state.runs)
  return useMemo(() => workBots(conversations, agents, runs), [conversations, agents, runs])
}
