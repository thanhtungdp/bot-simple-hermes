import { createStore } from 'zustand/vanilla'

const KEY = 'simple.appearance'

/** `auto` là theo cài đặt sáng tối của máy. */
export const APPEARANCES = ['light', 'dark', 'auto'] as const
export type Appearance = (typeof APPEARANCES)[number]

const saved = (): Appearance => {
  try {
    const value = globalThis.localStorage?.getItem(KEY)
    return APPEARANCES.find((mode) => mode === value) ?? 'light'
  } catch {
    return 'light'
  }
}

/** Nền sáng hay tối, nhớ theo từng máy và có hiệu lực cả ở trang đăng nhập. */
export const appearance = createStore(() => ({ mode: saved() }))

export function setAppearance(mode: Appearance) {
  appearance.setState({ mode })
  try {
    globalThis.localStorage?.setItem(KEY, mode)
  } catch {
    // Không lưu được thì lần mở sau về lại nền sáng.
  }
}
