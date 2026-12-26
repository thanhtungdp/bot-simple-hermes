import type { BoardItem } from '@simple/contracts'
import { previewOf, type Translate } from '@simple/i18n'
import type { Api } from './api'
import type { ChatStore } from './chat-store'
import { withEntry } from './merge'

/** Mục nằm ở đầu khung chat: bình chọn mà mình chưa bỏ phiếu, rồi tới tin ghim mới nhất. */
export const boardHighlight = (items: BoardItem[], userId: string) =>
  items.find(
    ({ kind, options }) =>
      kind === 'poll' && !options.some(({ voters }) => voters.some(({ id }) => id === userId)),
  ) ?? items.find(({ kind }) => kind === 'pin')

export const pinsOf = (items: readonly BoardItem[] | undefined) =>
  (items ?? []).filter(({ kind }) => kind === 'pin')

/** Tin ghim hiện dạng chữ thường, bỏ các dấu định dạng. Tin chỉ có file thì hiện tên file. */
export function textOfPin({ text, message }: BoardItem, t: Translate) {
  // Máy chủ trước bản 0.25 chưa gửi file kèm theo.
  const files = message?.files ?? []
  return text || files.length > 0 ? previewOf({ text, files }, t) : t('board.pinnedFile')
}

/** Đưa mục ở `from` tới chỗ `to`, các mục ở giữa dồn lại. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/** Bảng tin của các cuộc trò chuyện đã mở: ghim, ghi chú, bình chọn, nhắc hẹn. */
export class BoardStore {
  constructor(
    private readonly api: Api,
    private readonly store: ChatStore,
  ) {}

  async load(id: string) {
    const { items } = await this.api.board(id)
    this.store.setState(({ board }) => ({ board: withEntry(board, id, items) }))
  }

  /** Đổi thứ tự trên máy trước, máy chủ từ chối thì lấy lại thứ tự cũ. */
  async reorder(id: string, ids: string[]) {
    const place = (item: BoardItem) => (item.kind === 'pin' ? ids.indexOf(item.id) : ids.length)
    this.store.setState(({ board }) => ({
      board: withEntry(
        board,
        id,
        [...(board[id] ?? [])].sort((a, b) => place(a) - place(b)),
      ),
    }))
    try {
      await this.api.reorderPins(id, ids)
    } catch (error) {
      await this.refresh(id)
      throw error
    }
  }

  /** Cuộc trò chuyện chưa mở thì sẽ tải khi mở. */
  async refresh(id: string) {
    if (this.store.getState().board[id]) await this.load(id)
  }
}
