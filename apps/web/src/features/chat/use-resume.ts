import { covers, type Place, placeKey, spanOf, type TimelineItem } from '@simple/chat-core'
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { VListHandle } from 'virtua'
import { useChat, useEngine } from '../../app/chat-provider'
import { usePane } from '../work/pane-context'
import { holdSteady } from './use-jump'

const seqAt = (item: TimelineItem | undefined) =>
  item?.type === 'message' ? item.message.seq : undefined

/** Tin gần nhất từ vị trí này trở lên, không có thì lấy tin đầu tiên. Dòng khác có thể biến mất. */
function anchorAt(items: TimelineItem[], from: number) {
  for (let index = Math.min(from, items.length - 1); index >= 0; index -= 1) {
    const seq = seqAt(items[index])
    if (seq !== undefined) return { index, seq }
  }
  const index = items.findIndex((item) => item.type === 'message')
  const seq = seqAt(items[index])
  return seq === undefined ? undefined : { index, seq }
}

/**
 * Mở lại một nơi đã xem thì đứng đúng chỗ đang đọc lần trước. Đang ở cuối thì vẫn về cuối.
 * `skip` khi sắp nhảy tới một tin cụ thể.
 */
export function useResume(
  place: Place,
  items: TimelineItem[],
  list: RefObject<VListHandle | null>,
  skip: boolean,
) {
  const engine = useEngine()
  const id = place.conversationId
  const key = placeKey(place)
  const { trail } = engine
  // Bề ngang của khung đổi theo số khung đang mở, nên chiều cao đã đo không dùng lại được.
  const { wide } = usePane()
  const [spot] = useState(() => (skip ? undefined : trail.spotOf(key)))
  const [measured] = useState(() => trail.measuredOf(key))
  const waiting = useRef(Boolean(spot && !spot.atEnd))
  const newest = items.reduce((max, item) => Math.max(max, seqAt(item) ?? 0), 0)
  const [seen, setSeen] = useState(() => spot?.seen ?? Number.POSITIVE_INFINITY)
  const latest = useRef(items)
  latest.current = items

  const target = waiting.current && spot ? spot.seq : null
  const loaded = useChat((state) => Boolean(state.tails[id]))
  useEffect(() => {
    if (target !== null && loaded) void engine.history.around(place, target)
  }, [engine, place, target, loaded])
  const span = useChat((state) => spanOf(state, place))
  const reached = target !== null && covers(span, target)
  /** Đang xem đoạn cũ thì tin cuối thật của cuộc trò chuyện nằm ngoài danh sách. */
  const end = useChat((state) => (span?.to ? (state.messages[id]?.at(-1)?.seq ?? 0) : 0))
  const beyond = useRef(end)
  beyond.current = end

  const release = useRef<() => void>(undefined)
  const ready = reached && items.length > 0
  useLayoutEffect(() => {
    if (!ready || !waiting.current || !spot) return
    waiting.current = false
    release.current = holdSteady(() => {
      const index = latest.current.findIndex((item) => (seqAt(item) ?? 0) >= spot.seq)
      if (index >= 0) list.current?.scrollToIndex(index, { align: 'start', offset: spot.shift })
    })
  }, [ready, spot, list])
  useEffect(() => () => release.current?.(), [])

  /** Gọi mỗi khi cuộn. */
  const keep = useCallback(
    (offset: number, atEnd: boolean) => {
      const handle = list.current
      if (!handle || waiting.current) return
      const anchor = anchorAt(latest.current, handle.findItemIndex(offset))
      if (!anchor) return
      const last = Math.max(
        beyond.current,
        anchorAt(latest.current, latest.current.length - 1)?.seq ?? 0,
      )
      const before = trail.spotOf(key)?.seen ?? last
      const spotNow = {
        seq: anchor.seq,
        shift: offset - handle.getItemOffset(anchor.index),
        atEnd,
        seen: atEnd ? last : before,
      }
      trail.keepSpot(key, spotNow)
      setSeen(atEnd ? Number.POSITIVE_INFINITY : spotNow.seen)
    },
    [trail, key, list],
  )

  // Chiều cao đã đo chỉ dùng lại được khi danh sách vẫn bắt đầu từ cùng một tin và cùng bề ngang.
  useLayoutEffect(
    () => () => {
      const handle = list.current
      const firstKey = latest.current[0]?.key
      if (handle && firstKey && !wide) {
        trail.keepMeasured(key, { cache: handle.cache, firstKey, width: window.innerWidth })
      }
    },
    [trail, key, list, wide],
  )
  const fits =
    !wide && measured?.firstKey === items[0]?.key && measured?.width === window.innerWidth
  return {
    waiting,
    keep,
    cache: fits ? measured?.cache : undefined,
    /** Có tin mới hơn tin cuối cùng đã thấy hay không. */
    seen: newest > seen ? seen : null,
  }
}
