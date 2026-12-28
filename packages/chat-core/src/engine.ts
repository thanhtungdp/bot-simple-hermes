import type { Conversation, LiveMessage, Message, Run } from '@simple/contracts'
import { type Api, ApiError } from './api'
import { BoardStore } from './board-store'
import type { ChatStore, Place } from './chat-store'
import { Drafts } from './drafts'
import { concealIn } from './expiry'
import { History, PAGE } from './history'
import type { LocalDb, Snapshots } from './local-db'
import { appendLive, mergeMessages, mergeRun, withEntry, withLastMessage } from './merge'
import { MessageReactions } from './message-reactions'
import { OpenRooms } from './open-rooms'
import { isTransient, Outbox } from './outbox'
import { OutgoingFiles } from './outgoing-files'
import { findRoom, forgetRooms, receiveComment, upgraded } from './rooms'
import { EMPTY, firstSpan, type Span } from './span'
import { losingTopics } from './topics'
import { Trail } from './trail'
import { Typing } from './typing'

const CATCH_UP_PAGE = 200
/** Thiếu nhiều hơn mức này thì lấy lại trang cuối cho nhanh, phần giữa tải khi cuộn lên. */
const MAX_GAP = 400
/** Số tin cuối của mỗi cuộc trò chuyện được lưu trên máy. */
const KEEP_ON_DEVICE = 200
const MAX_RETRY_MS = 30_000
const EXPIRY_MS = 30_000

/** Nơi duy nhất thay đổi trạng thái chat: đồng bộ với máy chủ, bản sao trên máy và tin chờ gửi. */
export class ChatEngine {
  private readonly queues = new Map<string, Promise<void>>()
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private failures = 0
  private readonly opening = new Map<string, Promise<void>>()
  private readonly rooms: OpenRooms
  readonly history: History
  readonly files: OutgoingFiles
  readonly reactions: MessageReactions
  readonly board: BoardStore
  readonly drafts: Drafts
  readonly typing: Typing
  readonly trail: Trail
  readonly outbox: Outbox
  private readonly dataListeners = new Set<(event: LiveMessage) => void>()
  private wasOnline = false
  private expiryTimer: ReturnType<typeof setInterval> | undefined

  constructor(
    private readonly api: Api,
    private readonly db: LocalDb,
    readonly store: ChatStore,
    private readonly userId: string,
    private readonly onSignedOut: () => void,
  ) {
    this.rooms = new OpenRooms(store)
    this.files = new OutgoingFiles(api, db, store)
    this.reactions = new MessageReactions(api, db, store)
    this.history = new History(api, store, {
      inOrder: (id, task) => this.inOrder(`sync:${id}`, task),
      guard: (task) => this.guard(task),
      recall: (id) => this.recall(id),
    })
    this.board = new BoardStore(api, store)
    this.drafts = new Drafts(store)
    this.typing = new Typing(api, store, userId)
    this.trail = new Trail(userId)
    this.outbox = new Outbox(api, db, store, {
      userId,
      files: this.files,
      drafts: this.drafts,
      receiveMessage: (message) => this.receiveMessage(message),
      inOrder: (key, task) => this.inOrder(key, task),
      delivered: () => {
        this.failures = 0
      },
      syncLater: () => this.syncLater(),
      onSignedOut,
    })
  }

  get snapshots(): Snapshots {
    return this.db
  }

  async hydrate() {
    await this.db.eraseExpired()
    this.expiryTimer = setInterval(() => void this.hideExpired(), EXPIRY_MS)
    const [conversations, pending] = await Promise.all([this.db.conversations(), this.db.pending()])
    const waiting = pending.map((item) =>
      item.state === 'sending' ? { ...item, state: 'waiting' as const } : item,
    )
    this.store.setState({
      conversations: conversations.map(upgraded),
      pending: waiting,
      ready: conversations.length > 0,
    })
    concealIn(this.store)
  }

  /** Tin hết hạn thì biến mất trên máy đúng giờ, kể cả khi đang mất mạng. */
  private async hideExpired() {
    concealIn(this.store)
    await this.db.eraseExpired()
  }

  /**
   * Gọi mỗi lần nối được: lấy phần đã lỡ rồi gửi các tin đang chờ. Chỉ tải lại nơi đang mở, vì các
   * nơi khác sẽ tự lấy phần còn thiếu lúc được mở lại.
   */
  sync = async () => {
    await this.guard(async () => {
      await this.refreshConversations()
      await Promise.all(this.rooms.visible.map((id) => this.loadRoom(id)))
    })
    const { pending } = this.store.getState()
    if (pending.length === 0 && !this.retryTimer) this.failures = 0
    const ids = new Set(pending.map((item) => item.conversationId))
    for (const id of ids) this.outbox.flush(id)
  }

  /** Vừa nối được. Nối lại sau khi đứt thì mục Dữ liệu cũng có thể đã lỡ thay đổi của người khác. */
  online() {
    if (this.wasOnline) for (const listener of this.dataListeners) listener({ type: 'resync' })
    this.wasOnline = true
    return this.sync()
  }

  close() {
    clearTimeout(this.retryTimer)
    clearInterval(this.expiryTimer)
    this.typing.close()
    this.trail.close()
  }

  /**
   * Yêu cầu hỏng trong khi đường thời gian thực vẫn sống thì sẽ không có lần nối lại nào,
   * nên phải tự hẹn đồng bộ lại. Khi đường đó đã đứt thì lần nối sau lo việc này.
   */
  private syncLater() {
    if (this.retryTimer || this.store.getState().link !== 'online') return
    const delay = Math.min(MAX_RETRY_MS, 1000 * 2 ** this.failures)
    this.failures += 1
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined
      void this.sync()
    }, delay)
  }

  async refreshConversations() {
    const [{ items, history }, agents, active] = await Promise.all([
      this.api.conversations(),
      this.api.agents(),
      this.api.activeRuns(),
      this.loadApprovals(),
      this.loadPeople(),
    ])
    if (await this.db.forgetIfRestored(history)) {
      this.store.setState({ messages: {}, tails: {}, windows: {}, runs: {} })
    }
    const before = this.store.getState().conversations
    this.store.setState({ conversations: items, agents: agents.items, ready: true })
    await Promise.all(losingTopics(before, items).map((id) => this.reload(id)))
    this.rooms.keepActiveRuns(active.items)
    await this.db.saveConversations(items)
  }

  /** Bỏ mọi tin đang giữ trên máy của một cuộc trò chuyện, đang mở thì tải lại. */
  private async reload(id: string) {
    const open = Boolean(this.store.getState().messages[id])
    await this.inOrder(`sync:${id}`, async () => {
      await this.db.clearMessages(id)
      forgetRooms(this.store, [id])
    })
    if (open) await this.catchUp(id)
  }

  async loadPeople() {
    const { items } = await this.api.people()
    this.store.setState({ people: Object.fromEntries(items.map((item) => [item.id, item])) })
  }

  async loadApprovals() {
    const [approvals, reviews] = await Promise.all([this.api.approvals(), this.api.reviews()])
    this.store.setState({ approvals: approvals.items, reviews: reviews.items })
  }

  /** Cuộc nhắn riêng với một bot, tạo mới nếu chưa có. */
  openAgent = (agentId: string) => this.enter(this.api.openAgent(agentId))

  /** Cuộc nhắn riêng với một người, tạo mới nếu chưa có. */
  openPerson = (userId: string) => this.enter(this.api.openPerson(userId))

  private async enter(opening: Promise<Conversation>): Promise<string> {
    const conversation = await opening
    const { conversations } = this.store.getState()
    if (!conversations.some((item) => item.id === conversation.id)) {
      this.store.setState({ conversations: [conversation, ...conversations] })
    }
    return conversation.id
  }

  /** Chạm vào hàng là gọi, khung chat mở ra lại gọi lần nữa, nên lần đang tải dở được dùng chung. */
  open(id: string): Promise<void> {
    const running = this.opening.get(id)
    if (running && this.rooms.current === id) return running
    const next = this.load(id).finally(() => {
      if (this.opening.get(id) === next) this.opening.delete(id)
    })
    this.opening.set(id, next)
    return next
  }

  private load(id: string) {
    this.rooms.enter(id)
    return this.guard(async () => {
      await this.recall(id)
      await this.loadRoom(id)
    })
  }

  /**
   * Vừa chạm vào một thread: hỏi luôn trang cuối của nó cùng lúc với việc đồng bộ. Thread cũ thường
   * không còn tin nào trong phần cuối của cuộc trò chuyện, chờ đồng bộ xong mới hỏi thì chậm gấp đôi.
   */
  openPlace = (place: Place) => {
    void this.history.prime(place)
    // Đổi thread trong cuộc trò chuyện đang mở thì phần chung vẫn đang được cập nhật, khỏi tải lại.
    const id = place.conversationId
    const live = this.rooms.current === id && this.store.getState().tails[id]
    return live ? Promise.resolve() : this.open(id)
  }

  /** Các nơi đang mở cạnh nhau, để có mạng trở lại thì khung nào cũng được đồng bộ. */
  show = (ids: string[]) => this.rooms.show(ids)

  /** Rời một nơi không nằm trong danh sách chat: thôi đồng bộ nó mỗi khi có mạng trở lại. */
  leave = (id: string) => this.rooms.leave(id)

  /** Lấy sẵn tin đã lưu trên máy, chưa hỏi máy chủ. */
  async recall(id: string) {
    if (this.store.getState().messages[id]) return
    this.rooms.prepare(id)
    const local = await this.db.recentMessages(id, PAGE)
    // Trong lúc đọc máy, lần mở khác có thể đã tải xong.
    if (this.store.getState().messages[id]) return
    this.patchMessages(id, () => local)
    const room = findRoom(this.store.getState(), id)
    this.setTail(id, firstSpan(local) ?? (room?.record && room.lastSeq === 0 ? EMPTY : undefined))
  }

  /** Trang tin mới nhất vừa lấy được trước khi mở, để lúc mở không phải chờ. */
  async warm(id: string, items: Message[]) {
    await this.recall(id)
    await this.inOrder(`sync:${id}`, async () => {
      const last = this.messagesOf(id).at(-1)?.seq
      if (last === undefined || (items[0]?.seq ?? 0) > last + 1) {
        await this.db.clearMessages(id)
        this.replaceTail(id, items)
      } else this.patchMessages(id, (current) => mergeMessages(current, items))
      await this.db.saveMessages(items)
    })
  }

  /** Không còn được xem thì không để lại tin nào, cả trong bộ nhớ lẫn trên máy. */
  async erase(id: string) {
    await this.inOrder(`sync:${id}`, async () => {
      this.rooms.forget(id)
      await this.db.clearMessages(id)
    })
  }

  private async loadRoom(id: string) {
    const room = findRoom(this.store.getState(), id)
    await Promise.all([
      this.catchUp(id),
      this.loadRuns(id),
      // Phần bình luận của một dòng không có bảng tin.
      !room?.record && this.board.load(id),
      // Vừa mở app bằng đường dẫn thẳng thì chưa biết đây là kênh hay không.
      room?.kind !== 'direct' && this.loadMembers(id),
    ])
  }

  /** Lần lượt theo từng cuộc trò chuyện để hai lần đồng bộ không ghi đè nhau. */
  private catchUp(id: string): Promise<void> {
    return this.inOrder(`sync:${id}`, async () => {
      const target = findRoom(this.store.getState(), id)?.lastSeq
      const last = this.messagesOf(id).at(-1)?.seq
      if (last === undefined || (target !== undefined && target - last > MAX_GAP)) {
        const { items } = await this.api.messages(id, { limit: PAGE })
        await this.db.clearMessages(id)
        this.replaceTail(id, items)
        return this.db.saveMessages(items)
      }
      for (let after = last; ; ) {
        const { items } = await this.api.messages(id, { afterSeq: after, limit: CATCH_UP_PAGE })
        if (items.length > 0) {
          this.patchMessages(id, (current) => mergeMessages(current, items))
          this.outbox.settle(items)
          await this.db.saveMessages(items)
        }
        after = items.at(-1)?.seq ?? after
        if (items.length < CATCH_UP_PAGE) break
      }
      await this.reactions.refresh(id)
      await this.refreshReviews(id)
      await this.db.trimMessages(id, KEEP_ON_DEVICE)
    })
  }

  setSearch(search: string) {
    this.store.setState({ search })
  }

  private async loadMembers(id: string) {
    const { items } = await this.api.members(id)
    this.store.setState(({ members }) => ({ members: withEntry(members, id, items) }))
  }

  /** Có kênh mới hoặc đổi thành viên. */
  private refreshChannels() {
    return this.guard(async () => {
      await this.refreshConversations()
      const { members } = this.store.getState()
      for (const id of this.rooms.visible) if (members[id]) await this.loadMembers(id)
    })
  }

  private async loadRuns(id: string) {
    const { items } = await this.api.runs(id)
    this.store.setState(({ runs }) => ({ runs: withEntry(runs, id, items) }))
  }

  /** Mục Dữ liệu có kho riêng, chỉ cần nghe chung một kết nối. */
  onData(listener: (event: LiveMessage) => void): () => void {
    this.dataListeners.add(listener)
    return () => this.dataListeners.delete(listener)
  }

  receive = (event: LiveMessage) => {
    if (['records', 'tables', 'chart', 'resync'].includes(event.type)) {
      for (const listener of this.dataListeners) listener(event)
    }
    if (event.type === 'resync') void this.sync()
    if (event.type === 'approvals') void this.guard(() => this.loadApprovals())
    if (event.type === 'conversations') void this.refreshChannels()
    if (event.type === 'message') this.receiveMessage(event.message, event.aside)
    if (event.type === 'board') {
      void this.guard(() => this.board.refresh(event.conversationId))
    }
    if (event.type === 'typing') this.typing.receive(event)
    if (event.type === 'review') this.receiveReview(event)
    if (event.type === 'reactions') this.reactions.receive(event)
    if (event.type === 'run') this.receiveRun(event.run)
    if (event.type === 'text') {
      this.store.setState(({ live }) => ({
        live: { ...live, [event.runId]: appendLive(live[event.runId], event) },
      }))
    }
  }

  receiveReview({ conversationId, messageId, review }: Extract<LiveMessage, { type: 'review' }>) {
    const found = this.messagesOf(conversationId).find(({ id }) => id === messageId)
    if (!found) return
    const next = { ...found, review }
    this.patchMessages(conversationId, (list) => mergeMessages(list, [next]))
    void this.db.saveMessages([next])
  }

  /** File chờ duyệt có thể đã được duyệt trong lúc máy này mất mạng. */
  private async refreshReviews(id: string) {
    const waiting = this.messagesOf(id).filter(({ review }) => review?.status === 'waiting')
    for (const { seq } of waiting) {
      const { items } = await this.api.messages(id, { afterSeq: seq - 1, limit: 1 })
      this.patchMessages(id, (list) => mergeMessages(list, items))
      await this.db.saveMessages(items)
    }
  }

  /** `aside` là bình luận của một dòng dữ liệu, không thuộc danh sách chat. */
  receiveMessage(message: Message, aside = false) {
    const id = message.conversationId
    const { conversations, messages, rooms } = this.store.getState()
    if (aside || rooms[id]) receiveComment(this.store, message)
    else {
      if (!conversations.some((item) => item.id === id)) {
        void this.guard(() => this.refreshConversations())
      }
      this.store.setState({ conversations: withLastMessage(conversations, message, this.userId) })
    }

    const current = messages[id]
    const expected = (current?.at(-1)?.seq ?? 0) + 1
    if (current && message.seq > expected) void this.guard(() => this.catchUp(id))
    else if (current && message.seq === expected) {
      this.patchMessages(id, (list) => mergeMessages(list, [message]))
      void this.db.saveMessages([message])
    }
    this.outbox.settle([message])
    this.typing.settle(message)
    if (message.runId) this.dropLive(message.runId)
  }

  receiveRun(run: Run) {
    this.store.setState(({ runs }) => ({
      runs: { ...runs, [run.conversationId]: mergeRun(runs[run.conversationId] ?? [], run) },
    }))
    if (run.status === 'queued') this.dropLive(run.id)
  }

  /** Tắt thông báo, ghim lên đầu, hẹn giờ tự xóa: máy chủ trả về bản mới của cuộc trò chuyện. */
  async changeConversation(change: Promise<Conversation>) {
    const next = await change
    this.store.setState(({ conversations }) => ({
      conversations: conversations.map((item) => (item.id === next.id ? next : item)),
    }))
  }

  markRead(id: string) {
    const conversation = this.store.getState().conversations.find((item) => item.id === id)
    if (!conversation || conversation.lastReadSeq >= conversation.lastSeq) return
    const { lastSeq } = conversation
    this.store.setState(({ conversations }) => ({
      conversations: conversations.map((item) =>
        item.id === id ? { ...item, lastReadSeq: lastSeq } : item,
      ),
    }))
    void this.guard(async () => void (await this.api.markRead(id, lastSeq)))
  }

  markTopicRead(id: string, topicId: string) {
    const topic = this.store
      .getState()
      .conversations.find((item) => item.id === id)
      ?.topics.find((item) => item.id === topicId)
    if (!topic || topic.unread === 0) return
    this.store.setState(({ conversations }) => ({
      conversations: conversations.map((item) =>
        item.id === id
          ? { ...item, topics: item.topics.map((t) => (t === topic ? { ...t, unread: 0 } : t)) }
          : item,
      ),
    }))
    void this.guard(async () => void (await this.api.markRead(id, topic.lastSeq, topicId)))
  }

  private messagesOf = (id: string) => this.store.getState().messages[id] ?? []

  private patchMessages(id: string, update: (current: Message[]) => Message[]) {
    this.store.setState(({ messages }) => ({
      messages: { ...messages, [id]: update(messages[id] ?? []) },
    }))
  }

  private setTail(id: string, tail: Span | undefined) {
    if (tail) this.store.setState(({ tails }) => ({ tails: { ...tails, [id]: tail } }))
  }

  /** Lỡ quá nhiều tin: phần cuối bắt đầu lại từ trang mới nhất. Đoạn cũ đang đọc thì giữ nguyên. */
  private replaceTail(id: string, items: Message[]) {
    this.store.setState(({ messages, tails, windows }) => {
      const kept = Object.entries(windows).filter(
        ([, { conversationId, span }]) => conversationId !== id || span.to !== null,
      )
      const reading = kept.some(([, { conversationId }]) => conversationId === id)
      const old = reading ? (messages[id] ?? []) : []
      return {
        messages: { ...messages, [id]: mergeMessages(old, items) },
        tails: {
          ...tails,
          [id]: { from: items[0]?.seq ?? 0, to: null, start: items.length < PAGE },
        },
        windows: Object.fromEntries(kept),
      }
    })
  }

  private dropLive(runId: string) {
    this.store.setState(({ live: { [runId]: _, ...live } }) => ({ live }))
  }

  private inOrder(key: string, task: () => Promise<void>): Promise<void> {
    const next = (this.queues.get(key) ?? Promise.resolve()).catch(() => {}).then(task)
    this.queues.set(key, next)
    return next
  }

  private async guard(task: () => Promise<void>) {
    try {
      await task()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.onSignedOut()
      else if (isTransient(error)) this.syncLater()
      else throw error
    }
  }
}
