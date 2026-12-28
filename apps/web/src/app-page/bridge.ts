import { PAGE_HEAR } from '@simple/chat-core'

/** Đầu nối mà app đặt sẵn trong trang. */
interface AppWindow {
  ReactNativeWebView?: { postMessage: (data: string) => void }
}
const app = window as AppWindow

export const post = <M>(message: M) => app.ReactNativeWebView?.postMessage(JSON.stringify(message))

/** App gọi `hear` mỗi khi có gì mới. */
export function openBridge<M>(hear: (message: M) => void) {
  Object.assign(window, { [PAGE_HEAR]: hear })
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
