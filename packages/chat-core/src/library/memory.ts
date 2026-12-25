import type { ChatEngine } from '../engine'
import {
  ANY,
  type LibraryChoice,
  type LibraryItem,
  type LibraryQuery,
  openLibrary,
} from './library'
import type { PagedList } from './paged-list'

/** Nhớ kho đang xem dở, để nhảy tới một tin rồi quay lại vẫn đúng chỗ cũ. */
export class LibraryMemory {
  choice: LibraryChoice = { tab: 'image', search: '', type: ANY, senderId: ANY, days: ANY }
  scroll = 0
  private known: { key: string; list: PagedList<LibraryItem> } | undefined

  open(query: LibraryQuery): PagedList<LibraryItem> {
    const key = JSON.stringify(query)
    if (this.known?.key !== key) this.known = { key, list: openLibrary(query) }
    return this.known.list
  }
}

const memories = new WeakMap<ChatEngine, LibraryMemory>()

/** Kho chung của lần đăng nhập này. Đăng xuất thì mất theo. */
export function libraryMemory(engine: ChatEngine): LibraryMemory {
  const memory = memories.get(engine) ?? new LibraryMemory()
  memories.set(engine, memory)
  return memory
}
