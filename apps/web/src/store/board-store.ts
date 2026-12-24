import type { Api } from '../lib/api'
import type { ChatStore } from './chat-store'

/** Bảng tin của các cuộc trò chuyện đã mở: ghim, ghi chú, bình chọn, nhắc hẹn. */
export class BoardStore {
  constructor(
    private readonly api: Api,
    private readonly store: ChatStore,
  ) {}

  async load(id: string) {
    const { items } = await this.api.board(id)
    this.store.setState(({ board }) => ({ board: { ...board, [id]: items } }))
  }

  /** Cuộc trò chuyện chưa mở thì sẽ tải khi mở. */
  async refresh(id: string) {
    if (this.store.getState().board[id]) await this.load(id)
  }
}
