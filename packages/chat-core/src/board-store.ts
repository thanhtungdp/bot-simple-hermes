import type { BoardItem } from '@simple/contracts'
import type { Api } from './api'
import type { ChatStore } from './chat-store'
import { withEntry } from './merge'

/** Mục nằm ở đầu khung chat: bình chọn mà mình chưa bỏ phiếu, rồi tới tin ghim mới nhất. */
export const boardHighlight = (items: BoardItem[], userId: string) =>
  items.find(
    ({ kind, options }) =>
      kind === 'poll' && !options.some(({ voters }) => voters.some(({ id }) => id === userId)),
  ) ?? items.find(({ kind }) => kind === 'pin')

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

  /** Cuộc trò chuyện chưa mở thì sẽ tải khi mở. */
  async refresh(id: string) {
    if (this.store.getState().board[id]) await this.load(id)
  }
}
