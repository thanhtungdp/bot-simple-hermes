import { type BotThread, botThreads } from '@simple/chat-core'
import type { Agent, Conversation } from '@simple/contracts'
import { useMemo } from 'react'
import { useChat } from '../../app/chat-provider'
import { usePreview } from '../../app/preview'

export interface WorkBot {
  agent: Pick<Agent, 'id' | 'name' | 'color' | 'shape' | 'avatar'>
  /** Trống khi chưa từng nhắn cho bot này. */
  conversation: Conversation | undefined
  threads: BotThread[]
}

/** Mọi bot người này dùng được cùng các thread của mình với nó. Bot đã ghim đứng trước. */
export function useBots(): WorkBot[] {
  const conversations = useChat((state) => state.conversations)
  const agents = useChat((state) => state.agents)
  const runs = useChat((state) => state.runs)
  const { preview } = usePreview()
  return useMemo(() => {
    const visible = (id: string) => !preview || preview.agentIds.includes(id)
    const opened = conversations
      .flatMap((conversation) => {
        const { agent, id, pinned } = conversation
        if (!agent || !visible(agent.id)) return []
        return [{ agent, pinned, conversation, threads: botThreads(conversation, runs[id]) }]
      })
      .toSorted((a, b) => Number(b.pinned) - Number(a.pinned))
    const known = new Set(opened.map(({ agent }) => agent.id))
    return [
      ...opened,
      ...agents
        .filter(({ id, enabled }) => enabled && !known.has(id) && visible(id))
        .map((agent) => ({ agent, conversation: undefined, threads: [] })),
    ]
  }, [conversations, agents, runs, preview])
}
