import type { Message, TypingNotice } from '@simple/contracts'
import type { Api } from '../lib/api'
import type { ChatStore, Place } from './chat-store'
import { placeKey } from './chat-store'

/** Báo lại sau mỗi khoảng này khi vẫn còn gõ. */
const ANNOUNCE_MS = 3_000
/** Không nghe báo lại trong khoảng này thì coi như đã thôi gõ. */
const SILENCE_MS = 6_000

const same = (a: TypingNotice, b: TypingNotice) =>
  a.user.id === b.user.id && a.conversationId === b.conversationId

/** Ai đang gõ ở đâu. Chỉ là lời báo thoáng qua, mất cũng không sao. */
export class Typing {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>()
  private last = { key: '', at: 0 }

  constructor(
    private readonly api: Api,
    private readonly store: ChatStore,
    private readonly userId: string,
  ) {}

  announce(place: Place) {
    const key = placeKey(place)
    const now = Date.now()
    if (this.store.getState().link !== 'online') return
    if (this.last.key === key && now - this.last.at < ANNOUNCE_MS) return
    this.last = { key, at: now }
    this.api.typing(place).catch(() => {})
  }

  /** Gửi xong mà gõ tiếp thì báo lại ngay. */
  sent() {
    this.last = { key: '', at: 0 }
  }

  receive(notice: TypingNotice) {
    if (notice.user.id === this.userId) return
    this.store.setState(({ typing }) => ({
      typing: [...typing.filter((item) => !same(item, notice)), notice],
    }))
    const key = `${notice.conversationId}:${notice.user.id}`
    clearTimeout(this.timers.get(key))
    this.timers.set(
      key,
      setTimeout(() => this.drop(notice.conversationId, notice.user.id), SILENCE_MS),
    )
  }

  /** Tin đã tới thì người đó gõ xong. */
  settle({ conversationId, sender }: Message) {
    if (sender.kind === 'user' && sender.id) this.drop(conversationId, sender.id)
  }

  close() {
    for (const timer of this.timers.values()) clearTimeout(timer)
  }

  private drop(conversationId: string, userId: string) {
    const { typing } = this.store.getState()
    const next = typing.filter(
      (item) => item.conversationId !== conversationId || item.user.id !== userId,
    )
    if (next.length < typing.length) this.store.setState({ typing: next })
  }
}
