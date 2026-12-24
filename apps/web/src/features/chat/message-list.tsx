import type { Conversation } from '@simple/contracts'
import { cx, IconButton, Spinner } from '@simple/ui-web'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { VList, type VListHandle } from 'virtua'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { type Place, placeKey } from '../../store/chat-store'
import { SelectionMenu } from './selection-menu'
import { buildChannelTimeline, buildTimeline, inThread, type TimelineItem } from './timeline'
import { TimelineRow } from './timeline-row'
import { useJump } from './use-jump'
import { useResume } from './use-resume'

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

/** Đúng phần thuộc về nơi đang xem: luồng chính, một topic, hoặc một luồng trả lời. */
function useItems(conversation: Conversation, place: Place): TimelineItem[] {
  const { id, topicsEnabled } = conversation
  const { threadId, topicId } = place
  const messages = useChat((state) => state.messages[id]) ?? NO_MESSAGES
  const runs = useChat((state) => state.runs[id]) ?? NO_MESSAGES
  const allPending = useChat((state) => state.pending)
  return useMemo(() => {
    const inTopic = (item: { topicId?: string | null }) =>
      !topicsEnabled || (item.topicId ?? null) === topicId
    const pending = allPending.filter(
      (item) =>
        item.conversationId === id &&
        (item.threadId ?? null) === threadId &&
        (threadId !== null || inTopic(item)),
    )
    if (threadId) {
      return buildTimeline(
        inThread(messages, threadId),
        runs.filter((run) => run.threadId === threadId),
        pending,
        new Set([threadId]),
      )
    }
    return buildChannelTimeline(messages.filter(inTopic), runs.filter(inTopic), pending)
  }, [messages, runs, allPending, id, threadId, topicId, topicsEnabled])
}

export function MessageList({
  conversation,
  place,
  empty,
}: {
  conversation: Conversation
  place: Place
  /** Hiện khi đã tải hết mà không có tin nào. */
  empty?: ReactNode
}) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const { id, kind, topicsEnabled } = conversation
  const { threadId } = place
  const list = useRef<VListHandle>(null)
  const frame = useRef<HTMLDivElement>(null)
  const items = useItems(conversation, place)
  const jump = useJump(id, items, list)
  const resume = useResume(id, placeKey(place), items, list, jump.pending)
  const following = useRef(!jump.pending && !resume.waiting.current)
  const [away, setAway] = useState(false)

  const prepended = usePrepended(items)
  // Trang tin của kênh có thể gồm toàn tin ở luồng khác hoặc topic khác, nên phải tải thêm cho đủ.
  const loaded = useChat((state) => state.messages[id]?.length ?? 0)
  const complete = useChat((state) => state.reachedStart[id] ?? false)
  useEffect(() => {
    if (threadId || loaded === 0 || items.length >= MIN_ROWS) return
    void (topicsEnabled ? engine.fill(id) : engine.loadOlder(id))
  }, [engine, id, threadId, topicsEnabled, items.length, loaded])
  const activeIds = items.flatMap((item) => (item.type === 'run' ? [item.run.id] : []))
  const latest = items.findLast(
    (item) => item.type === 'message' && item.message.sender.id !== me.id,
  )?.key
  const { seen } = resume
  const unseen =
    seen === null
      ? 0
      : items.filter(
          (item) =>
            item.type === 'message' && item.message.seq > seen && item.message.sender.id !== me.id,
        ).length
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
    resume.keep(offset, following.current)
    if (offset < LOAD_OLDER_AT && !threadId) void engine.loadOlder(id)
  }

  if (items.length === 0 && empty) {
    return (
      <div className="grid flex-1 place-items-center px-6 text-center text-muted">
        {complete ? empty : <Spinner size={28} />}
      </div>
    )
  }
  return (
    <div ref={frame} className="relative min-h-0 flex-1">
      <LiveWatcher runIds={activeIds} onGrow={keepBottom} />
      <VList
        data-messages
        ref={list}
        cache={resume.cache}
        shift={prepended}
        onScroll={onScroll}
        className="h-full"
      >
        {items.map((item, index) => (
          <div
            key={item.key}
            className={cx(
              'mx-auto w-full max-w-205 px-4 max-sm:px-2.5',
              item.type === 'message' && !item.first ? 'pt-1' : 'pt-3',
              // Chừa chỗ cho nút cảm xúc nằm đè góc dưới của tin cuối.
              index === items.length - 1 && 'pb-4',
              item.type === 'message' && item.message.seq === jump.flash && 'animate-flash',
            )}
          >
            <TimelineRow
              item={item}
              conversationId={id}
              showNames={kind === 'channel'}
              draftKey={placeKey(place)}
              latest={item.key === latest}
            />
          </div>
        ))}
      </VList>
      <SelectionMenu conversationId={id} frame={frame} />
      {away && (
        <span className="absolute right-4 bottom-3">
          <IconButton
            icon="chevronDown"
            label={unseen > 0 ? t('chat.unseen', { count: unseen }) : t('chat.newMessages')}
            onClick={() => toBottom(true)}
            className="border border-line bg-surface shadow-pop"
          />
          {unseen > 0 && (
            <span className="pointer-events-none absolute -top-2 left-1/2 min-w-5 -translate-x-1/2 rounded-full bg-accent px-1.5 text-center text-[11px] leading-5 font-bold text-on-accent">
              {unseen > 99 ? '99+' : unseen}
            </span>
          )}
        </span>
      )}
    </div>
  )
}
