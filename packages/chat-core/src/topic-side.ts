import { createStore } from 'zustand/vanilla'

const KEY = 'simple.topics'

const saved = () => {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'top'
  } catch {
    return false
  }
}

/**
 * Thanh topic nằm ngang dưới đầu khung chat, hay là cột bên trái như mặc định. Nhớ theo từng máy,
 * vì điện thoại hẹp và màn hình lớn thường hợp hai kiểu khác nhau.
 */
export const topicSide = createStore(() => ({ top: saved() }))

export function flipTopicSide() {
  const top = !topicSide.getState().top
  topicSide.setState({ top })
  try {
    globalThis.localStorage?.setItem(KEY, top ? 'top' : 'left')
  } catch {
    // Không lưu được thì lần mở sau về lại cột bên trái.
  }
}
