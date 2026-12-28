import { type WorkBot, workBots } from '@simple/chat-core'
import { useMemo } from 'react'
import { useChat } from '../../app/chat-provider'
import { usePreview } from '../../app/preview'

/** Mọi bot người này dùng được. Đang xem thử vai trò khác thì chỉ hiện bot của vai trò đó. */
export function useBots(): WorkBot[] {
  const conversations = useChat((state) => state.conversations)
  const agents = useChat((state) => state.agents)
  const runs = useChat((state) => state.runs)
  const { preview } = usePreview()
  return useMemo(() => {
    const bots = workBots(conversations, agents, runs)
    return preview ? bots.filter(({ agent }) => preview.agentIds.includes(agent.id)) : bots
  }, [conversations, agents, runs, preview])
}
