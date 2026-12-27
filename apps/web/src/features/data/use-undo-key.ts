import type { TableRows } from '@simple/chat-core'
import { useEffect } from 'react'

/** Ctrl Z cho các cách xem không phải lưới. Lưới tự lo phím của nó, ô đang gõ chữ thì của trình duyệt. */
export function useUndoKey(rows: Pick<TableRows, 'undo'>, on: boolean) {
  useEffect(() => {
    if (!on) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'z' || event.shiftKey || !(event.ctrlKey || event.metaKey))
        return
      const { target } = event
      if (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable]'))
        return
      event.preventDefault()
      void rows.undo()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [rows, on])
}
