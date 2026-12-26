import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

export type RecordMode = 'side' | 'center'
const KEY = 'simple.openRecord'

/** Mỗi người tự chọn, nhớ trên máy này. */
const store = createStore<{ mode: RecordMode }>(() => ({
  mode: localStorage.getItem(KEY) === 'center' ? 'center' : 'side',
}))

export const useRecordMode = () => useStore(store, ({ mode }) => mode)
export function setRecordMode(mode: RecordMode) {
  localStorage.setItem(KEY, mode)
  store.setState({ mode })
}
