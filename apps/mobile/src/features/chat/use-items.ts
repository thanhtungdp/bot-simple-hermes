import { itemsAt, type Place, spanOf, type TimelineItem } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { useMemo, useRef } from 'react'
import { useChat } from '../../state/chat'
import { useMe } from '../../state/session'
import { sameItem } from './timeline-row'

const NONE: never[] = []

/** Tin không đổi thì giữ nguyên đối tượng cũ, để danh sách chỉ vẽ lại đúng dòng vừa đổi. */
function useStable(items: TimelineItem[]): TimelineItem[] {
  const before = useRef(new Map<string, TimelineItem>())
  return useMemo(() => {
    const kept = items.map((item) => {
      const old = before.current.get(item.key)
      return old && sameItem(old, item) ? old : item
    })
    before.current = new Map(kept.map((item) => [item.key, item]))
    return kept
  }, [items])
}

export function useItems({ id, topicsEnabled }: Conversation, place: Place) {
  const me = useMe().id
  const all = useChat((state) => state.messages[id]) ?? NONE
  const span = useChat((state) => spanOf(state, place))
  const allRuns = useChat((state) => state.runs[id]) ?? NONE
  const allPending = useChat((state) => state.pending)
  const items = useMemo(
    () => itemsAt({ all, span, allRuns, allPending, place, topicsEnabled, me }),
    [all, span, allRuns, allPending, place, topicsEnabled, me],
  )
  return { items: useStable(items), span }
}
