import { themeById } from '@simple/brand'
import type { BoardState } from '@simple/chat-core'
import { applyTheme } from '@simple/ui-web'
import { useLayoutEffect } from 'react'

/** Màu và cỡ chữ theo lựa chọn của người dùng trong app. */
export function useAppLook({ theme, reading }: Partial<Pick<BoardState, 'theme' | 'reading'>>) {
  const { id, dark } = theme ?? {}
  useLayoutEffect(() => {
    if (id !== undefined) applyTheme(themeById(id, dark), reading)
  }, [id, dark, reading])
}
