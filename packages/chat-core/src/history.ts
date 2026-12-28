import type { Message } from '@simple/contracts'
import type { Api, PageRange } from './api'
import { type ChatStore, type Place, placeKey } from './chat-store'
import { mergeMessages } from './merge'
import { covers, type Span, spanOf } from './span'

export const PAGE = 50
/** Tin cần tới ở gần phần đang có thì nối thêm, xa hơn thì chỉ tải đoạn quanh nó. */
const NEAR = 200

interface Deps {
  /** Chung hàng đợi với việc đồng bộ của cuộc trò chuyện. */
  inOrder: (conversationId: string, task: () => Promise<void>) => Promise<void>
  guard: (task: () => Promise<void>) => Promise<void>
  /** Lấy tin đã lưu trên máy. */
  recall: (conversationId: string) => Promise<void>
}

/** Tải tin cũ theo từng đoạn, đúng phần của nơi đang xem. */
export class History {
  /** Cuộn gọi liên tục, nhưng mỗi phía chỉ tải một trang một lúc. */
  private readonly loading = new Map<string, Promise<void>>()

  constructor(
    private readonly api: Api,
    private readonly store: ChatStore,
    private readonly deps: Deps,
  ) {}

  /**
   * Lấy trước trang cuối của một topic. Chỉ ghép vào khi cuộc trò chuyện đã đồng bộ tới đó, nếu không
   * thì phần giữa của các topic khác sẽ bị hở. Bỏ qua cũng không sao, vì khung chat tự tải khi thiếu.
   */
  prime(place: Place) {
    const { topicId } = place
    if (!topicId || this.filled(place)) return
    // Rê chuột, bấm rồi khung chat mở ra đều gọi tới đây, chỉ cần hỏi một lần.
    return this.single(`prime:${placeKey(place)}`, () => this.fetchLast(place))
  }

  /** Rê chuột tới một thread: lấy sẵn để bấm là thấy ngay. Cuộc trò chuyện chưa mở lần nào thì thôi. */
  peek(place: Place) {
    if (this.store.getState().tails[place.conversationId]) void this.prime(place)
  }

  private fetchLast(place: Place) {
    const id = place.conversationId
    return this.deps.guard(async () => {
      const items = await this.page(place, { limit: PAGE })
      await this.deps.recall(id)
      await this.deps.inOrder(id, async () => {
        const { messages, tails } = this.store.getState()
        const known = messages[id]?.at(-1)?.seq ?? 0
        if (!tails[id] || this.filled(place) || (items.at(-1)?.seq ?? 0) > known) return
        const start = items.length < PAGE
        this.keep(place, items, { from: items[0]?.seq ?? 0, to: null, start })
      })
    })
  }

  /** Đang có đoạn riêng, hoặc phần cuối chung đã đủ một màn hình của nơi này. */
  private filled(place: Place) {
    const state = this.store.getState()
    const { topicId, conversationId: id } = place
    if (state.windows[placeKey(place)] || state.tails[id]?.start) return true
    return (state.messages[id] ?? []).filter((item) => item.topicId === topicId).length >= PAGE / 2
  }

  /** Tải thêm phía trước chỗ đang xem. */
  older = (place: Place) =>
    this.once(`older:${placeKey(place)}`, place, async (span) => {
      if (!span || span.start) return
      const items = await this.page(place, { beforeSeq: span.from, limit: PAGE })
      const start = items.length < PAGE
      this.keep(place, items, { ...span, from: items[0]?.seq ?? span.from, start })
    })

  /** Tải thêm phía sau, khi đang xem một đoạn cũ chưa nối tới tin mới nhất. */
  newer = (place: Place) =>
    this.once(`newer:${placeKey(place)}`, place, async (span) => {
      if (!span || span.to === null) return
      const items = await this.page(place, { afterSeq: span.to, limit: PAGE })
      const to = items.length < PAGE ? null : (items.at(-1)?.seq ?? null)
      this.keep(place, items, { ...span, to })
    })

  /** Có đủ tin quanh số thứ tự này, để nhảy tới kết quả tìm kiếm hay chỗ đang đọc lần trước. */
  around = (place: Place, seq: number) =>
    this.run(place, async (span) => {
      const tail = this.store.getState().tails[place.conversationId]
      if (!span || !tail || covers(span, seq)) return
      if (covers(tail, seq)) return this.latest(place)
      if (span.to === null && span.from - seq <= NEAR) {
        const limit = Math.min(NEAR, span.from - seq + PAGE / 2)
        const items = await this.page(place, { beforeSeq: span.from, limit })
        const start = items.length < limit
        return this.keep(place, items, { ...span, from: items[0]?.seq ?? span.from, start })
      }
      const [before, after] = await Promise.all([
        this.page(place, { beforeSeq: seq + 1, limit: PAGE }),
        this.page(place, { afterSeq: seq, limit: PAGE }),
      ])
      this.keep(place, [...before, ...after], {
        from: before[0]?.seq ?? seq,
        to: after.length < PAGE ? null : (after.at(-1)?.seq ?? null),
        start: before.length < PAGE,
      })
    })

  /** Bỏ đoạn cũ đang xem, quay về phần cuối. */
  latest(place: Place) {
    if (!spanOf(this.store.getState(), place)?.to) return
    this.store.setState(({ windows: { [placeKey(place)]: _, ...windows } }) => ({ windows }))
  }

  private once(key: string, place: Place, task: (span: Span | undefined) => Promise<void>) {
    return this.single(key, () => this.run(place, task))
  }

  private single(key: string, task: () => Promise<void>) {
    const running = this.loading.get(key)
    if (running) return running
    const next = task().finally(() => this.loading.delete(key))
    this.loading.set(key, next)
    return next
  }

  private run(place: Place, task: (span: Span | undefined) => Promise<void> | void) {
    return this.deps.guard(() =>
      this.deps.inOrder(place.conversationId, async () => {
        await task(spanOf(this.store.getState(), place))
      }),
    )
  }

  /** Nơi chỉ gồm một phần của cuộc trò chuyện thì chỉ hỏi máy chủ đúng phần đó. */
  private filterOf({ conversationId, threadId, topicId }: Place) {
    if (threadId) return { threadId }
    const { conversations } = this.store.getState()
    const split = conversations.find(({ id }) => id === conversationId)?.topicsEnabled
    return split ? { topicId: topicId ?? 'general' } : undefined
  }

  private async page(place: Place, range: PageRange) {
    const { items } = await this.api.messages(place.conversationId, {
      ...range,
      ...this.filterOf(place),
    })
    return items
  }

  private keep(place: Place, items: Message[], span: Span) {
    const id = place.conversationId
    this.store.setState(({ messages, tails, windows }) => {
      const merged = { ...messages, [id]: mergeMessages(messages[id] ?? [], items) }
      const { [placeKey(place)]: _, ...others } = windows
      const tail = tails[id]
      const joined = tail && (span.to === null || span.to >= tail.from - 1)
      // Không lọc thì đoạn này đã liền với phần cuối, mọi nơi khác cũng dùng được.
      if (joined && !this.filterOf(place)) {
        const next = span.from <= tail.from ? { ...span, to: null } : tail
        return { messages: merged, tails: { ...tails, [id]: next }, windows: others }
      }
      const window = { conversationId: id, span: joined ? { ...span, to: null } : span }
      return { messages: merged, windows: { ...others, [placeKey(place)]: window } }
    })
  }
}
