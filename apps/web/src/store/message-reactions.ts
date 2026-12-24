import type { Emoji, LiveMessage, Message, Person, Reaction } from '@simple/contracts'
import type { Api } from '../lib/api'
import type { LocalDb } from '../lib/local-db'
import type { ChatStore } from './chat-store'
import { saveLastEmoji } from './last-emoji'
import { within } from './span'

/** Bấm vào cảm xúc mình đã thả thì gỡ, chưa thả thì thêm. */
export function toggled(reactions: Reaction[], emoji: Emoji, me: Person, on: boolean): Reaction[] {
  const others = reactions.map((item) =>
    item.emoji === emoji ? { emoji, users: item.users.filter(({ id }) => id !== me.id) } : item,
  )
  if (!on) return others.filter(({ users }) => users.length > 0)
  if (!others.some((item) => item.emoji === emoji)) return [...others, { emoji, users: [me] }]
  return others.map((item) => (item.emoji === emoji ? { emoji, users: [...item.users, me] } : item))
}

export const hasReacted = (reactions: Reaction[], emoji: Emoji, userId: string) =>
  reactions.some((item) => item.emoji === emoji && item.users.some(({ id }) => id === userId))

/**
 * Cảm xúc đổi cả ở những tin cũ, nên không đi theo số thứ tự của tin. Đang nối thì nhận từng thay
 * đổi. Nối lại sau khi mất mạng thì hỏi lại một lần cho những đoạn đang có.
 */
export class MessageReactions {
  constructor(
    private readonly api: Api,
    private readonly db: LocalDb,
    private readonly store: ChatStore,
  ) {}

  async toggle({ id, conversationId, reactions = [] }: Message, emoji: Emoji, me: Person) {
    const on = !hasReacted(reactions, emoji, me.id)
    if (on) {
      this.store.setState({ lastEmoji: emoji })
      saveLastEmoji(emoji)
    }
    this.set(conversationId, new Map([[id, toggled(reactions, emoji, me, on)]]))
    try {
      const saved = await this.api.react(id, emoji, on)
      this.set(conversationId, new Map([[id, saved.reactions]]))
    } catch (error) {
      this.set(conversationId, new Map([[id, reactions]]))
      throw error
    }
  }

  receive(event: Extract<LiveMessage, { type: 'reactions' }>) {
    this.set(event.conversationId, new Map([[event.messageId, event.reactions]]))
  }

  async refresh(conversationId: string) {
    const { messages, tails, windows } = this.store.getState()
    const all = messages[conversationId] ?? []
    const spans = Object.values(windows).flatMap((window) =>
      window.conversationId === conversationId ? window.span : [],
    )
    const tail = tails[conversationId]
    if (tail) spans.push(tail)
    // Chỉ hỏi đúng những đoạn đang có, vì giữa chúng có thể là hàng nghìn tin chưa tải.
    await Promise.all(
      spans.map(async (span) => {
        const held = within(all, span)
        const first = held[0]?.seq
        if (first === undefined) return
        const { items } = await this.api.reactions(conversationId, first, span.to ?? undefined)
        const latest = new Map(held.map(({ id }): [string, Reaction[]] => [id, []]))
        for (const { messageId, reactions } of items) latest.set(messageId, reactions)
        this.set(conversationId, latest)
      }),
    )
  }

  /** Tin không đổi thì giữ nguyên đối tượng cũ, để màn hình không vẽ lại. */
  private set(conversationId: string, next: Map<string, Reaction[]>) {
    const current = this.store.getState().messages[conversationId]
    if (!current) return
    const changed: Message[] = []
    const updated = current.map((message) => {
      const reactions = next.get(message.id)
      if (!reactions || JSON.stringify(reactions) === JSON.stringify(message.reactions ?? [])) {
        return message
      }
      const patched = { ...message, reactions }
      changed.push(patched)
      return patched
    })
    if (changed.length === 0) return
    this.store.setState(({ messages }) => ({
      messages: { ...messages, [conversationId]: updated },
    }))
    void this.db.saveMessages(changed)
  }
}
