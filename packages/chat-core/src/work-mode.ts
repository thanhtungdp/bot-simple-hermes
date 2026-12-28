import { createStore } from 'zustand/vanilla'

const KEY = 'simple.work'

export interface WorkMode {
  /** Đang ở chế độ làm việc: thread nằm dưới từng bot, câu trả lời trải rộng. */
  on: boolean
  /** Gom thread theo trạng thái thay vì theo bot. */
  byState: boolean
  /** Các bot đang thu gọn. */
  folded: string[]
}

const saved = (): WorkMode => {
  try {
    const { on, byState, folded } = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}')
    return {
      on: on === true,
      byState: byState === true,
      folded: Array.isArray(folded) ? folded : [],
    }
  } catch {
    return { on: false, byState: false, folded: [] }
  }
}

/** Nhắn tin hay Làm việc. Nhớ theo từng máy, vì mỗi máy thường dùng cho một kiểu việc. */
export const workMode = createStore<WorkMode>(saved)

/** Thu gọn hoặc mở lại các thread của một bot. */
export function flipBot(agentId: string) {
  const { folded } = workMode.getState()
  setWorkMode({
    folded: folded.includes(agentId) ? folded.filter((id) => id !== agentId) : [...folded, agentId],
  })
}

export function setWorkMode(change: Partial<WorkMode>) {
  workMode.setState(change)
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(workMode.getState()))
  } catch {
    // Không lưu được thì lần mở sau về lại Nhắn tin.
  }
}
