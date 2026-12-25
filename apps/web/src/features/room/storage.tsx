import { LibraryMemory, type LibraryTab } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useMe } from '../../app/session'
import { Library } from '../library/library'

/** Mọi người và mọi bot có mặt trong cuộc trò chuyện. */
function useSenders({ id, peer, agents }: Conversation) {
  const me = useMe()
  const members = useChat((state) => state.members[id])
  const people = members ?? (peer ? [me, peer] : [me])
  return [...agents, ...people].map(({ id: value, name: label }) => ({ value, label }))
}

/** Kho lưu trữ của một cuộc trò chuyện. */
export function Storage({ conversation, tab }: { conversation: Conversation; tab: LibraryTab }) {
  const [memory] = useState(() => {
    const made = new LibraryMemory()
    made.choice.tab = tab
    return made
  })
  return (
    <Library conversationId={conversation.id} memory={memory} senders={useSenders(conversation)} />
  )
}
