import { type FromPage, PAGE_HEAR, type PageState, type ToPage } from '@simple/chat-core'
import { createStore } from 'zustand/vanilla'

/** Đầu nối mà app đặt sẵn trong trang. */
interface AppWindow {
  ReactNativeWebView?: { postMessage: (data: string) => void }
}
const app = window as AppWindow

export const post = (message: FromPage) =>
  app.ReactNativeWebView?.postMessage(JSON.stringify(message))

/** Những gì app vừa cho biết. Trống là chưa nhận được gì. */
export const appState = createStore<Partial<PageState>>(() => ({}))
/** Ảnh đại diện theo mã. */
export const faces = createStore<Record<string, string>>(() => ({}))

type Look = Extract<ToPage, { type: 'look' }>['at']
let onLook = (_at: Look) => {}
export const listenLook = (listener: typeof onLook) => {
  onLook = listener
}

/** App gọi hàm này mỗi khi có gì mới. */
export function openBridge() {
  Object.assign(window, {
    [PAGE_HEAR]: (message: ToPage) => {
      if (message.type === 'state') appState.setState(message.state)
      if (message.type === 'face') faces.setState({ [message.id]: message.image })
      if (message.type === 'look') onLook(message.at)
    },
  })
  // Rung theo cách của app: trang web trên iPhone không rung được.
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: () => {
      post({ type: 'lift' })
      return true
    },
  })
  window.addEventListener('error', ({ message }) => post({ type: 'failed', reason: message }))
  post({ type: 'ready' })
}
