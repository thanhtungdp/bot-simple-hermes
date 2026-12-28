import type { Run } from '@simple/contracts'
import type { ChatStore } from './chat-store'
import { forgetRooms } from './rooms'

/** Số nơi mở gần nhất còn giữ tin trong bộ nhớ. */
const KEEP = 8

/** Nơi nào đang mở, nơi nào vừa rời. Quá nhiều thì bỏ tin của nơi cũ nhất khỏi bộ nhớ. */
export class OpenRooms {
  /** Mở gần nhất nằm cuối. */
  private recent: string[] = []
  /** Không đồng bộ khi có mạng trở lại, nhưng còn giữ tin để quay lại là thấy ngay. */
  private aside: string[] = []
  /** Những nơi đang mở cạnh nhau trong chế độ làm việc. */
  private beside: string[] = []

  constructor(private readonly store: ChatStore) {}

  get current() {
    return this.recent.at(-1)
  }

  /** Mọi nơi người dùng đang nhìn thấy. */
  get visible(): string[] {
    const { current } = this
    return [...new Set(current ? [current, ...this.beside] : this.beside)]
  }

  show(ids: string[]) {
    this.beside = ids
  }

  enter(id: string) {
    this.drop(id)
    this.recent = this.trimmed([...this.recent, id])
  }

  /** Rời một nơi không nằm trong danh sách chat. */
  leave(id: string) {
    this.drop(id)
    this.aside = this.trimmed([...this.aside, id])
  }

  /** Giữ tin của một nơi chưa mở. */
  prepare(id: string) {
    if (!this.recent.includes(id)) this.leave(id)
  }

  /** Quên hẳn. */
  forget(id: string) {
    this.drop(id)
    forgetRooms(this.store, [id])
  }

  private drop(id: string) {
    this.recent = this.recent.filter((item) => item !== id)
    this.aside = this.aside.filter((item) => item !== id)
  }

  private trimmed(ids: string[]) {
    const old = ids.slice(0, -KEEP)
    forgetRooms(
      this.store,
      old.filter((id) => !this.beside.includes(id)),
    )
    return ids.slice(-KEEP)
  }

  /** Nơi không đang mở chỉ cần biết việc đang chạy, để danh sách hiện đúng trạng thái của bot. */
  keepActiveRuns(active: Run[]) {
    const { runs } = this.store.getState()
    const opened = this.visible.filter((id) => runs[id])
    const next = Object.fromEntries(opened.map((id) => [id, runs[id] ?? []]))
    for (const run of active) {
      if (opened.includes(run.conversationId)) continue
      next[run.conversationId] = [...(next[run.conversationId] ?? []), run]
    }
    this.store.setState({ runs: next })
  }
}
