import type { Agent, Colleague, Message } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { useMemo } from 'react'
import { useChat } from '../../state/chat'
import { useMe } from '../../state/session'
import { useMessageSearch } from './use-search'

export type ListRow =
  | { type: 'room'; key: string }
  | { type: 'agent'; key: string; agent: Agent }
  | { type: 'person'; key: string; person: Colleague }
  | { type: 'message'; key: string; message: Message }

/** Cuộc trò chuyện, rồi bot chưa nhắn, rồi người và tin tìm được. */
export function useRows(search: string): ListRow[] {
  const me = useMe()
  const query = search.trim()
  const conversations = useChat((state) => state.conversations)
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  const messages = useMessageSearch(query)
  return useMemo(() => {
    const key = searchKey(query)
    // Tên chỉ cần bỏ dấu khi đang tìm. Bình thường danh sách chạy lại sau mỗi tin mới.
    const matches = (name: string) => !key || searchKey(name).includes(key)
    const opened = new Set(conversations.map((item) => item.agent?.id ?? item.peer?.id))
    const rooms = conversations
      .filter((item) => matches(item.title))
      // Người khác mới mở mà chưa nhắn gì thì chưa cần thấy.
      .filter((item) => !item.peer || item.lastSeq > 0 || item.createdBy === me.id)
      .toSorted((a, b) => Number(b.pinned) - Number(a.pinned))
    const others = agents.filter(
      ({ id, name, enabled }) => enabled && !opened.has(id) && matches(name),
    )
    const found = Object.values(people).filter(
      ({ id, name }) => key && id !== me.id && !opened.has(id) && matches(name),
    )
    return [
      ...rooms.map(({ id }): ListRow => ({ type: 'room', key: id })),
      ...others.map((agent): ListRow => ({ type: 'agent', key: agent.id, agent })),
      ...found.map((person): ListRow => ({ type: 'person', key: person.id, person })),
      ...messages.map((message): ListRow => ({ type: 'message', key: message.id, message })),
    ]
  }, [conversations, agents, people, messages, query, me.id])
}
