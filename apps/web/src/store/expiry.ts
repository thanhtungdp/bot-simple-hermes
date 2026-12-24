import type { Message } from '@simple/contracts'
import type { ChatStore } from './chat-store'

export const isExpired = ({ expiresAt, erased }: Message, now = Date.now()) =>
  !erased && Boolean(expiresAt) && Date.parse(expiresAt ?? '') <= now

export const conceal = (message: Message): Message => ({
  ...message,
  text: '',
  files: [],
  mentions: [],
  reactions: [],
  erased: true,
  expiresAt: null,
})

/** Bỏ nội dung các tin hết hạn khỏi màn hình. Không có tin nào thì không đụng tới trạng thái. */
export function concealIn(store: ChatStore) {
  const { messages, conversations } = store.getState()
  const now = Date.now()
  const swap = (message: Message) => (isExpired(message, now) ? conceal(message) : message)
  const changed = Object.entries(messages).filter(([, list]) =>
    list.some((message) => isExpired(message, now)),
  )
  if (changed.length > 0) {
    const next = changed.map(([id, list]) => [id, list.map(swap)] as const)
    store.setState({ messages: { ...messages, ...Object.fromEntries(next) } })
  }
  if (conversations.some(({ lastMessage }) => lastMessage && isExpired(lastMessage, now))) {
    store.setState({
      conversations: conversations.map((item) =>
        item.lastMessage ? { ...item, lastMessage: swap(item.lastMessage) } : item,
      ),
    })
  }
}
