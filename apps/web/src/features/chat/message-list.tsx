import type { Conversation } from '@simple/contracts'
import { cx, IconButton } from '@simple/ui-web'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { VList, type VListHandle } from 'virtua'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { buildTimeline, type TimelineItem } from './timeline'
import { TimelineRow } from './timeline-row'

const NEAR_BOTTOM = 80
const LOAD_OLDER_AT = 600
const NO_MESSAGES: never[] = []

/** Tin cũ được chèn lên đầu thì phải giữ nguyên chỗ đang đọc. */
function usePrepended(items: TimelineItem[]): boolean {
  const previous = useRef<{ first?: string; last?: string }>({})
  const ids = items.filter((item) => item.type === 'message')
  const edges = { first: ids[0]?.key, last: ids.at(-1)?.key }
  const prepended =
    previous.current.first !== undefined &&
    previous.current.first !== edges.first &&
    previous.current.last === edges.last
  useEffect(() => {
    previous.current = edges
  })
  return prepended
}

/** Báo mỗi khi chữ bot đang viết dài thêm. Tách riêng để cả danh sách không phải vẽ lại. */
function LiveWatcher({ runIds, onGrow }: { runIds: string[]; onGrow: () => void }) {
  const length = useChat((state) =>
    runIds.reduce((sum, id) => sum + (state.live[id]?.text.length ?? 0), 0),
  )
  // Chạy lại khi độ dài chữ đổi
  useLayoutEffect(onGrow, [length, onGrow])
  return null
}

export function MessageList({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { id, agent } = conversation
  const messages = useChat((state) => state.messages[id]) ?? NO_MESSAGES
  const runs = useChat((state) => state.runs[id]) ?? NO_MESSAGES
  const allPending = useChat((state) => state.pending)
  const list = useRef<VListHandle>(null)
  const following = useRef(true)
  const [away, setAway] = useState(false)

  const items = useMemo(
    () =>
      buildTimeline(
        messages,
        runs,
        allPending.filter((item) => item.conversationId === id),
      ),
    [messages, runs, allPending, id],
  )
  const prepended = usePrepended(items)
  const activeIds = items.flatMap((item) => (item.type === 'run' ? [item.run.id] : []))
  const pendingCount = items.filter((item) => item.type === 'pending').length

  const count = useRef(items.length)
  count.current = items.length
  const toBottom = useCallback((smooth = false) => {
    list.current?.scrollToIndex(count.current - 1, { align: 'end', smooth })
  }, [])
  const keepBottom = useCallback(() => {
    if (following.current) toBottom()
  }, [toBottom])

  // Chạy lại khi nội dung danh sách đổi
  useLayoutEffect(keepBottom, [items, keepBottom])
  // Tự mình vừa gửi tin thì luôn về cuối, dù đang đọc phía trên.
  useLayoutEffect(() => {
    if (pendingCount > 0) toBottom()
  }, [pendingCount, toBottom])
  useEffect(() => {
    window.addEventListener('resize', keepBottom)
    return () => window.removeEventListener('resize', keepBottom)
  }, [keepBottom])

  const onScroll = (offset: number) => {
    const handle = list.current
    if (!handle) return
    following.current = handle.scrollSize - handle.viewportSize - offset < NEAR_BOTTOM
    setAway(!following.current)
    if (offset < LOAD_OLDER_AT) void engine.loadOlder(id)
  }

  return (
    <div className="relative min-h-0 flex-1">
      <LiveWatcher runIds={activeIds} onGrow={keepBottom} />
      <VList ref={list} shift={prepended} onScroll={onScroll} className="h-full">
        {items.map((item) => (
          <div
            key={item.key}
            className={cx(
              'mx-auto w-full max-w-205 px-4',
              item.type === 'message' && !item.first ? 'pt-1' : 'pt-3',
            )}
          >
            <TimelineRow item={item} agent={agent} />
          </div>
        ))}
      </VList>
      {away && (
        <IconButton
          icon="chevronDown"
          label={t('chat.newMessages')}
          onClick={() => toBottom(true)}
          className="absolute right-4 bottom-3 border border-line bg-surface shadow-pop"
        />
      )}
    </div>
  )
}
