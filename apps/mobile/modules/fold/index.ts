import { requireOptionalNativeModule } from 'expo'
import { useSyncExternalStore } from 'react'

/** Bản lề của máy gập, tính theo dp trong cửa sổ của app. */
export interface Fold {
  left: number
  top: number
  right: number
  bottom: number
  /** Bản lề chạy dọc, chia màn hình thành trái và phải. */
  vertical: boolean
  /** Hai nửa tách rời nhau: máy hai màn hình, hoặc đang gập nửa chừng. */
  separating: boolean
}

interface FoldModule {
  current: () => Fold | null
  addListener: (
    name: 'onChange',
    listener: (event: { fold: Fold | null }) => void,
  ) => {
    remove: () => void
  }
}

const native = requireOptionalNativeModule<FoldModule>('SimpleFold')
let latest: Fold | null = native?.current() ?? null
const listeners = new Set<() => void>()

native?.addListener('onChange', ({ fold }) => {
  latest = fold
  for (const notify of listeners) notify()
})

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useFold = (): Fold | null =>
  useSyncExternalStore(
    subscribe,
    () => latest,
    () => null,
  )
