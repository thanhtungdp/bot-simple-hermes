import { useEffect, useState } from 'react'
import { useColumns } from '../../lib/use-media'
import { MAX_PANES, MIN_PANE, panes } from './panes'

const fit = (width: number) => Math.max(1, Math.min(MAX_PANES, Math.floor(width / MIN_PANE)))

/** Số khung vừa với bề ngang còn lại, sau khi trừ danh sách và cột bên phải. */
export function usePaneRoom(): [(element: HTMLElement | null) => void, number] {
  const wide = useColumns() === 3
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [count, setCount] = useState(1)
  useEffect(() => {
    if (!element) return
    const observer = new ResizeObserver(() => setCount(fit(element.clientWidth)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  const room = wide ? count : 1
  // Dòng thread cần biết có mở thêm khung được không.
  useEffect(() => panes.setState({ room }), [room])
  return [setElement, room]
}
