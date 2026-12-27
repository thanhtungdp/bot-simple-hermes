import type { FromPage, PageState, ToPage } from '@simple/chat-core'
import { createStore } from 'zustand/vanilla'
import * as bridge from '../app-page/bridge'

export const post = (message: FromPage) => bridge.post(message)

/** Những gì app vừa cho biết. Trống là chưa nhận được gì. */
export const appState = createStore<Partial<PageState>>(() => ({}))
/** Ảnh đại diện theo mã. */
export const faces = createStore<Record<string, string>>(() => ({}))

type Look = Extract<ToPage, { type: 'look' }>['at']
let onLook = (_at: Look) => {}
export const listenLook = (listener: typeof onLook) => {
  onLook = listener
}

export function hear(message: ToPage) {
  if (message.type === 'state') appState.setState(message.state)
  if (message.type === 'face') faces.setState({ [message.id]: message.image })
  if (message.type === 'look') onLook(message.at)
}
