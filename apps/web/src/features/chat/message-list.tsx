import type { Conversation } from '@simple/contracts'
import { cx, IconButton } from '@simple/ui-web'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { VList, type VListHandle } from 'virtua'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { buildChannelTimeline, buildTimeline, inThread, type TimelineItem } from './timeline'
import { TimelineRow } from './timeline-row'
import { useJump } from './use-jump'

const NEAR_BOTTOM = 80
const LOAD_OLDER_AT = 600
/** Ít hơn mức này thì màn hình chưa đầy, không cuộn được để tải thêm. */
const MIN_ROWS = 25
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

/** Đúng phần thuộc về nơi đang xem: cả cuộc nhắn riêng, luồng chính của kênh, hoặc một chủ đề. */
function useItems({ id, kind }: Conversation, threadId: string | null): TimelineItem[] {
  const messages = useChat((state) => state.messages[id]) ?? NO_MESSAGES
  const runs = useChat((state) => state.runs[id]) ?? NO_MESSAGES
  const allPending = useChat((state) => state.pending)
  return useMemo(() => {
    const pending = allPending.filter(
      (item) => item.conversationId === id && (item.threadId ?? null) === threadId,
    )
    if (threadId) {
      return buildTimeline(
        inThread(messages, threadId),
        runs.filter((run) => run.threadId === threadId),
        pending,
        new Set([threadId]),
      )
    }
    if (kind === 'channel') return buildChannelTimeline(messages, runs, pending)
    return buildTimeline(messages, runs, pending)
  }, [messages, runs, allPending, id, kind, threadId])
}

export function MessageList({
  conversation,
  threadId = null,
}: {
  conversation: Conversation
  threadId?: string | null
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const { id, kind } = conversation
  const list = useRef<VListHandle>(null)
  const frame = useRef<HTMLDivElement>(null)
  const items = useItems(conversation, threadId)
  const jump = useJump(id, items, list)
  const following = useRef(!jump.pending)
  const [away, setAway] = useState(false)

  const prepended = usePrepended(items)
  // Trang tin của kênh có thể gồm toàn trả lời trong chủ đề, nên luồng chính phải tải thêm cho đủ.
  useEffect(() => {
    if (!threadId && items.length > 0 && items.length < MIN_ROWS) void engine.loadOlder(id)
  }, [engine, id, threadId, items.length])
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

  // Đang nhảy tới một tin cũ thì không kéo về cuối nữa.
  if (jump.pending) following.current = false
  // Chạy lại khi nội dung danh sách đổi
  useLayoutEffect(keepBottom, [items, keepBottom])
  // Tự mình vừa gửi tin thì luôn về cuối, dù đang đọc phía trên.
  useLayoutEffect(() => {
    if (pendingCount > 0) toBottom()
  }, [pendingCount, toBottom])
  // Khung nhìn đổi cỡ, hoặc tin cao thêm sau khi vẽ (ảnh, bảng, nút duyệt), thì vẫn giữ ở cuối.
  useEffect(() => {
    const view = frame.current?.querySelector('[data-messages]')
    if (!view) return
    const observer = new ResizeObserver(keepBottom)
    observer.observe(view)
    if (view.firstElementChild) observer.observe(view.firstElementChild)
    return () => observer.disconnect()
  }, [keepBottom])

  const onScroll = (offset: number) => {
    const handle = list.current
    if (!handle) return
    following.current = handle.scrollSize - handle.viewportSize - offset < NEAR_BOTTOM
    setAway(!following.current)
    if (offset < LOAD_OLDER_AT && !threadId) void engine.loadOlder(id)
  }

  return (
    <div ref={frame} className="relative min-h-0 flex-1">
      <LiveWatcher runIds={activeIds} onGrow={keepBottom} />
      <VList data-messages ref={list} shift={prepended} onScroll={onScroll} className="h-full">
        {items.map((item) => (
          <div
            key={item.key}
            className={cx(
              'mx-auto w-full max-w-205 px-4',
              item.type === 'message' && !item.first ? 'pt-1' : 'pt-3',
              item.type === 'message' && item.message.seq === jump.flash && 'animate-flash',
            )}
          >
            <TimelineRow item={item} conversationId={id} showNames={kind === 'channel'} />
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
