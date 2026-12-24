import type { Conversation, LiveMessage, Message, Run } from '@simple/contracts'
import { type Api, ApiError } from '../lib/api'
import type { LocalDb } from '../lib/local-db'
import { BoardStore } from './board-store'
import type { ChatStore, LocalFile, PendingMessage, Place } from './chat-store'
import { concealIn } from './expiry'
import { appendLive, mergeMessages, mergeRun, withLastMessage } from './merge'
import { MessageReactions } from './message-reactions'
import { OutgoingFiles } from './outgoing-files'
import { Translator } from './translator'

const PAGE = 50
const CATCH_UP_PAGE = 200
/** Thiếu nhiều hơn mức này thì tải lại trang cuối cho nhanh, phần giữa tải khi cuộn lên. */
const MAX_GAP = 400
const MAX_RETRY_MS = 30_000
const EXPIRY_MS = 30_000

/** Lỗi sẽ tự hết: mất mạng, máy chủ đang khởi động lại, hoặc đang bị giới hạn tốc độ. */
const isTransient = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500 || error.status === 429

/** Bản sao trên máy có thể do phiên bản cũ của app lưu, chưa có các trường của kênh nhóm. */
const upgraded = (item: Conversation): Conversation => ({
  ...item,
  peer: item.peer ?? null,
  agents: item.agents ?? (item.agent ? [item.agent] : []),
  memberCount: item.memberCount ?? 1,
  createdBy: item.createdBy ?? null,
  muted: item.muted ?? false,
  pinned: item.pinned ?? false,
  ttlHours: item.ttlHours ?? null,
})

/** Nơi duy nhất thay đổi trạng thái chat: đồng bộ với máy chủ, bản sao trên máy và tin chờ gửi. */
export class ChatEngine {
  private readonly queues = new Map<string, Promise<void>>()
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private failures = 0
  readonly files: OutgoingFiles
  readonly reactions: MessageReactions
  readonly board: BoardStore
  readonly translator: Translator
  private expiryTimer: ReturnType<typeof setInterval> | undefined

  constructor(
    private readonly api: Api,
    private readonly db: LocalDb,
    readonly store: ChatStore,
    private readonly userId: string,
    private readonly onSignedOut: () => void,
  ) {
    this.files = new OutgoingFiles(api, db, store)
    this.reactions = new MessageReactions(api, db, store)
    this.board = new BoardStore(api, store)
    this.translator = new Translator(api, store)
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

  /** Gọi mỗi lần nối được: lấy phần đã lỡ rồi gửi các tin đang chờ. */
  sync = async () => {
    await this.guard(async () => {
      const open = Object.keys(this.store.getState().messages)
      await this.refreshConversations()
      await Promise.all(open.map((id) => this.loadRoom(id)))
    })
    const { pending } = this.store.getState()
    if (pending.length === 0 && !this.retryTimer) this.failures = 0
    const ids = new Set(pending.map((item) => item.conversationId))
    for (const id of ids) this.flush(id)
  }

  close() {
    clearTimeout(this.retryTimer)
    clearInterval(this.expiryTimer)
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
      this.store.setState({ messages: {}, reachedStart: {}, runs: {} })
    }
    this.store.setState({ conversations: items, agents: agents.items, ready: true })
    this.keepActiveRuns(active.items)
    await this.db.saveConversations(items)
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

  open(id: string) {
    return this.guard(async () => {
      if (!this.store.getState().messages[id]) {
        const local = await this.db.recentMessages(id, PAGE)
        this.patchMessages(id, () => local)
      }
      await this.loadRoom(id)
    })
  }

  private async loadRoom(id: string) {
    const room = this.store.getState().conversations.find((item) => item.id === id)
    await Promise.all([
      this.catchUp(id),
      this.loadRuns(id),
      this.board.load(id),
      room?.kind === 'channel' && this.loadMembers(id),
    ])
  }

  /** Lần lượt theo từng cuộc trò chuyện để hai lần đồng bộ không ghi đè nhau. */
  private catchUp(id: string): Promise<void> {
    return this.inOrder(`sync:${id}`, async () => {
      const { conversations } = this.store.getState()
      const target = conversations.find((item) => item.id === id)?.lastSeq
      const last = this.messagesOf(id).at(-1)?.seq
      if (last === undefined || (target !== undefined && target - last > MAX_GAP)) {
        const { items } = await this.api.messages(id, { limit: PAGE })
        await this.db.clearMessages(id)
        this.patchMessages(id, () => items)
        this.setReachedStart(id, items.length < PAGE)
        return this.db.saveMessages(items)
      }
      for (let after = last; ; ) {
        const { items } = await this.api.messages(id, { afterSeq: after, limit: CATCH_UP_PAGE })
        this.patchMessages(id, (current) => mergeMessages(current, items))
        this.settlePending(items)
        await this.db.saveMessages(items)
        after = items.at(-1)?.seq ?? after
        if (items.length < CATCH_UP_PAGE) break
      }
      await this.reactions.refresh(id)
      await this.refreshReviews(id)
    })
  }

  /** Tải lùi tới khi có tin mang số thứ tự này, để nhảy tới một kết quả tìm kiếm. */
  async loadUntil(id: string, seq: number) {
    for (;;) {
      const first = this.messagesOf(id)[0]?.seq
      if (first === undefined || first <= seq) return
      await this.loadOlder(id, CATCH_UP_PAGE)
      if (this.messagesOf(id)[0]?.seq === first) return
    }
  }

  setSearch(search: string) {
    this.store.setState({ search })
  }

  loadOlder(id: string, limit = PAGE) {
    return this.guard(() =>
      this.inOrder(`sync:${id}`, async () => {
        const first = this.messagesOf(id)[0]?.seq
        if (first === undefined || this.store.getState().reachedStart[id]) return
        const { items } = await this.api.messages(id, { beforeSeq: first, limit })
        this.patchMessages(id, (current) => mergeMessages(current, items))
        this.setReachedStart(id, items.length < limit)
        await this.db.saveMessages(items)
      }),
    )
  }

  /** Kênh chưa mở chỉ cần biết việc đang chạy, để danh sách hiện đúng trạng thái của bot. */
  private keepActiveRuns(active: Run[]) {
    const { messages, runs } = this.store.getState()
    const opened = Object.entries(runs).filter(([id]) => messages[id])
    const next: typeof runs = Object.fromEntries(opened)
    for (const run of active) {
      if (messages[run.conversationId]) continue
      next[run.conversationId] = [...(next[run.conversationId] ?? []), run]
    }
    this.store.setState({ runs: next })
  }

  private async loadMembers(id: string) {
    const { items } = await this.api.members(id)
    this.store.setState(({ members }) => ({ members: { ...members, [id]: items } }))
  }

  /** Có kênh mới hoặc đổi thành viên. */
  private refreshChannels() {
    return this.guard(async () => {
      await this.refreshConversations()
      const { conversations, members } = this.store.getState()
      const known = conversations.filter(({ id }) => members[id])
      await Promise.all(known.map(({ id }) => this.loadMembers(id)))
    })
  }

  private async loadRuns(id: string) {
    const { items } = await this.api.runs(id)
    this.store.setState(({ runs }) => ({ runs: { ...runs, [id]: items } }))
  }

  receive = (event: LiveMessage) => {
    if (event.type === 'resync') void this.sync()
    if (event.type === 'approvals') void this.guard(() => this.loadApprovals())
    if (event.type === 'conversations') void this.refreshChannels()
    if (event.type === 'message') this.receiveMessage(event.message)
    if (event.type === 'board') {
      void this.guard(() => this.board.refresh(event.conversationId))
    }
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

  private receiveMessage(message: Message) {
    const id = message.conversationId
    const { conversations, messages } = this.store.getState()
    if (!conversations.some((item) => item.id === id)) {
      void this.guard(() => this.refreshConversations())
    }
    this.store.setState({ conversations: withLastMessage(conversations, message) })

    const current = messages[id]
    const expected = (current?.at(-1)?.seq ?? 0) + 1
    if (current && message.seq > expected) void this.guard(() => this.catchUp(id))
    else if (current && message.seq === expected) {
      this.patchMessages(id, (list) => mergeMessages(list, [message]))
      void this.db.saveMessages([message])
    }
    this.settlePending([message])
    if (message.runId) this.dropLive(message.runId)
  }

  receiveRun(run: Run) {
    this.store.setState(({ runs }) => ({
      runs: { ...runs, [run.conversationId]: mergeRun(runs[run.conversationId] ?? [], run) },
    }))
    if (run.status === 'queued') this.dropLive(run.id)
  }

  send({ conversationId, threadId }: Place, text: string, files: LocalFile[] = []) {
    const item: PendingMessage = {
      clientId: crypto.randomUUID(),
      conversationId,
      threadId,
      text,
      files,
      createdAt: new Date().toISOString(),
      state: 'waiting',
      reason: null,
    }
    this.store.setState(({ pending }) => ({ pending: [...pending, item] }))
    void this.files
      .keep(files)
      .then(() => this.db.savePending(item))
      .finally(() => this.flush(conversationId))
  }

  retry(clientId: string) {
    const item = this.store.getState().pending.find((p) => p.clientId === clientId)
    if (!item) return
    // Máy chủ dọn các file tải lên mà không gửi, nên gửi lại bằng tay thì tải lại từ đầu.
    const files = item.files.map((file) => ({ ...file, uploadedId: null }))
    this.patchPending(clientId, { state: 'waiting', files, reason: null })
    this.flush(item.conversationId)
  }

  discard(clientId: string) {
    const item = this.store.getState().pending.find((p) => p.clientId === clientId)
    if (item) this.files.drop(item.files)
    this.store.setState(({ pending }) => ({
      pending: pending.filter((item) => item.clientId !== clientId),
    }))
    void this.db.deletePending(clientId)
  }

  /** Gửi lần lượt để tin không đảo thứ tự. Mất mạng thì dừng lại chờ lần nối sau. */
  private flush(conversationId: string) {
    void this.inOrder(`send:${conversationId}`, async () => {
      for (;;) {
        const item = this.store
          .getState()
          .pending.find((p) => p.conversationId === conversationId && p.state === 'waiting')
        if (!item) return
        this.patchPending(item.clientId, { state: 'sending' })
        try {
          const { text, clientId, threadId = null } = item
          const files = [...item.files]
          for (const [index, file] of files.entries()) {
            files[index] = await this.files.upload(conversationId, file)
            this.patchPending(clientId, { files: [...files] })
          }
          // Người dùng có thể đã xóa tin trong lúc file đang tải lên.
          if (!this.store.getState().pending.some((p) => p.clientId === clientId)) continue
          const fileIds = files.flatMap((file) => file.uploadedId ?? [])
          this.receiveMessage(
            await this.api.sendMessage(conversationId, { text, clientId, fileIds, threadId }),
          )
          this.failures = 0
        } catch (error) {
          const signedOut = error instanceof ApiError && error.status === 401
          const waits = signedOut || isTransient(error)
          const reason =
            error instanceof ApiError ? error.issues[0]?.message || error.message : null
          this.patchPending(
            item.clientId,
            waits ? { state: 'waiting' } : { state: 'failed', reason },
          )
          if (signedOut) return this.onSignedOut()
          if (waits) return this.syncLater()
        }
      }
    })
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

  setDraft(key: string, text: string) {
    this.store.setState(({ drafts }) => ({ drafts: { ...drafts, [key]: text } }))
  }

  setDraftFiles(key: string, files: LocalFile[]) {
    this.store.setState(({ draftFiles }) => ({ draftFiles: { ...draftFiles, [key]: files } }))
  }

  private messagesOf = (id: string) => this.store.getState().messages[id] ?? []

  private patchMessages(id: string, update: (current: Message[]) => Message[]) {
    this.store.setState(({ messages }) => ({
      messages: { ...messages, [id]: update(messages[id] ?? []) },
    }))
  }

  private setReachedStart(id: string, value: boolean) {
    this.store.setState(({ reachedStart }) => ({ reachedStart: { ...reachedStart, [id]: value } }))
  }

  private patchPending(clientId: string, change: Partial<PendingMessage>) {
    this.store.setState(({ pending }) => ({
      pending: pending.map((item) => (item.clientId === clientId ? { ...item, ...change } : item)),
    }))
    const item = this.store.getState().pending.find((p) => p.clientId === clientId)
    if (item) void this.db.savePending(item)
  }

  /** Tin đã có trên máy chủ thì bỏ bản chờ gửi, kể cả khi câu trả lời của lần gửi bị mất. */
  private settlePending(messages: Message[]) {
    const pending = this.store.getState().pending
    for (const { clientId, sender } of messages) {
      if (sender.id !== this.userId || !clientId) continue
      if (pending.some((item) => item.clientId === clientId)) this.discard(clientId)
    }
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
