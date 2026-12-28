import type { Place, TimelineItem } from '@simple/chat-core'
import { type RefObject, useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import type { VListHandle } from 'virtua'
import { useChat, useEngine } from '../../app/chat-provider'
import { usePane } from '../work/pane-context'

const FLASH_MS = 2_400
const CENTER_EVERY_MS = 100
const CENTER_FOR_MS = 1_000
const TAKE_OVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Các bước làm việc và ảnh tới sau có thể đẩy tin đi chỗ khác, nên đặt lại vị trí trong giây đầu.
 * Người dùng chạm vào là thôi ngay.
 */
export function holdSteady(place: () => void) {
  place()
  const timer = setInterval(place, CENTER_EVERY_MS)
  const stop = () => {
    clearInterval(timer)
    clearTimeout(end)
    for (const event of TAKE_OVER) window.removeEventListener(event, stop)
  }
  const end = setTimeout(stop, CENTER_FOR_MS)
  for (const event of TAKE_OVER) window.addEventListener(event, stop, { passive: true })
  return stop
}

/**
 * Nhảy tới tin có số thứ tự ghi trên địa chỉ (`?at=123`), tải đoạn quanh nó nếu cần, rồi tô sáng.
 * Bấm lại đúng kết quả đó vẫn nhảy, vì mỗi lần chuyển trang có một mã riêng.
 */
export function useJump(place: Place, items: TimelineItem[], list: RefObject<VListHandle | null>) {
  const engine = useEngine()
  const loaded = useChat((state) => Boolean(state.tails[place.conversationId]))
  const [params] = useSearchParams()
  const { key } = useLocation()
  // Địa chỉ trang chỉ nói về khung đang chọn.
  const { active } = usePane()
  const target = (active && Number(params.get('at'))) || null
  const done = useRef('')
  const [flash, setFlash] = useState<number | null>(null)
  const pending = target !== null && done.current !== key

  // Chạy lại khi bấm đúng kết quả cũ
  useEffect(() => {
    if (target !== null && loaded) void engine.history.around(place, target)
  }, [engine, place, target, key, loaded])

  const index = pending
    ? items.findIndex((item) => item.type === 'message' && item.message.seq === target)
    : -1
  const latest = useRef(items)
  latest.current = items
  const release = useRef<() => void>(undefined)

  useEffect(() => {
    if (index < 0) return
    done.current = key
    setFlash(target)
    release.current?.()
    release.current = holdSteady(() => {
      const now = latest.current.findIndex(
        (item) => item.type === 'message' && item.message.seq === target,
      )
      if (now >= 0) list.current?.scrollToIndex(now, { align: 'center' })
    })
  }, [index, list, target, key])
  useEffect(() => () => release.current?.(), [])

  useEffect(() => {
    if (flash === null) return
    const timer = setTimeout(() => setFlash(null), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flash])

  return { pending, flash }
}
