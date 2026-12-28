import { createStore } from 'zustand/vanilla'

const KEY = 'simple.work'

export interface WorkMode {
  /** Đang ở chế độ làm việc: thread nằm dưới từng bot, câu trả lời trải rộng. */
  on: boolean
  /** Gom thread theo trạng thái thay vì theo bot. */
  byState: boolean
}

const saved = (): WorkMode => {
  try {
    const { on, byState } = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}')
    return { on: on === true, byState: byState === true }
  } catch {
    return { on: false, byState: false }
  }
}

/** Nhắn tin hay Làm việc. Nhớ theo từng máy, vì mỗi máy thường dùng cho một kiểu việc. */
export const workMode = createStore<WorkMode>(saved)

export function setWorkMode(change: Partial<WorkMode>) {
  workMode.setState(change)
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(workMode.getState()))
  } catch {
    // Không lưu được thì lần mở sau về lại Nhắn tin.
  }
}
