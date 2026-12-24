import type { Message } from '@simple/contracts'
import { type Api, ApiError } from '../lib/api'
import type { LocalDb } from '../lib/local-db'
import {
  type ChatStore,
  type LocalFile,
  type PendingMessage,
  type Place,
  placeKey,
} from './chat-store'
import type { Drafts } from './drafts'
import type { OutgoingFiles } from './outgoing-files'

/** Lỗi sẽ tự hết: mất mạng, máy chủ đang khởi động lại, hoặc đang bị giới hạn tốc độ. */
export const isTransient = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500 || error.status === 429

interface Host {
  userId: string
  files: OutgoingFiles
  drafts: Drafts
  receiveMessage: (message: Message) => void
  inOrder: (key: string, task: () => Promise<void>) => Promise<void>
  /** Vừa gửi được một tin. */
  delivered: () => void
  syncLater: () => void
  onSignedOut: () => void
}

/** Tin chờ gửi: giữ trên máy, gửi lần lượt, tự gửi lại khi có mạng. */
export class Outbox {
  constructor(
    private readonly api: Api,
    private readonly db: LocalDb,
    private readonly store: ChatStore,
    private readonly host: Host,
  ) {}

  send(place: Place, text: string, files: LocalFile[] = []) {
    const { conversationId } = place
    const key = placeKey(place)
    const replyTo = this.store.getState().quotes[key] ?? null
    if (replyTo) this.host.drafts.setQuote(key, null)
    const item: PendingMessage = {
      clientId: crypto.randomUUID(),
      ...place,
      replyTo,
      text,
      files,
      createdAt: new Date().toISOString(),
      state: 'waiting',
      reason: null,
    }
    this.store.setState(({ pending }) => ({ pending: [...pending, item] }))
    void this.host.files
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
    if (item) this.host.files.drop(item.files)
    this.store.setState(({ pending }) => ({
      pending: pending.filter((item) => item.clientId !== clientId),
    }))
    void this.db.deletePending(clientId)
  }

  /** Gửi lần lượt để tin không đảo thứ tự. Mất mạng thì dừng lại chờ lần nối sau. */
  flush(conversationId: string) {
    void this.host.inOrder(`send:${conversationId}`, async () => {
      for (;;) {
        const item = this.store
          .getState()
          .pending.find((p) => p.conversationId === conversationId && p.state === 'waiting')
        if (!item) return
        this.patchPending(item.clientId, { state: 'sending' })
        try {
          const { text, clientId, threadId = null, topicId = null } = item
          const replyToId = item.replyTo?.id ?? null
          const files = [...item.files]
          for (const [index, file] of files.entries()) {
            files[index] = await this.host.files.upload(conversationId, file)
            this.patchPending(clientId, { files: [...files] })
          }
          // Người dùng có thể đã xóa tin trong lúc file đang tải lên.
          if (!this.store.getState().pending.some((p) => p.clientId === clientId)) continue
          const fileIds = files.flatMap((file) => file.uploadedId ?? [])
          this.host.receiveMessage(
            await this.api.sendMessage(conversationId, {
              text,
              clientId,
              fileIds,
              threadId,
              topicId,
              replyToId,
            }),
          )
          this.host.delivered()
        } catch (error) {
          const signedOut = error instanceof ApiError && error.status === 401
          const waits = signedOut || isTransient(error)
          const reason =
            error instanceof ApiError ? error.issues[0]?.message || error.message : null
          this.patchPending(
            item.clientId,
            waits ? { state: 'waiting' } : { state: 'failed', reason },
          )
          if (signedOut) return this.host.onSignedOut()
          if (waits) return this.host.syncLater()
        }
      }
    })
  }

  private patchPending(clientId: string, change: Partial<PendingMessage>) {
    this.store.setState(({ pending }) => ({
      pending: pending.map((item) => (item.clientId === clientId ? { ...item, ...change } : item)),
    }))
    const item = this.store.getState().pending.find((p) => p.clientId === clientId)
    if (item) void this.db.savePending(item)
  }

  /** Tin đã có trên máy chủ thì bỏ bản chờ gửi, kể cả khi câu trả lời của lần gửi bị mất. */
  settle(messages: Message[]) {
    const pending = this.store.getState().pending
    for (const { clientId, sender } of messages) {
      if (sender.id !== this.host.userId || !clientId) continue
      if (pending.some((item) => item.clientId === clientId)) this.discard(clientId)
    }
  }
}
