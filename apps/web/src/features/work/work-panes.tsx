import { topicAt } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { cx, IconButton } from '@simple/ui-web'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { ThreadView } from '../chat/thread-view'
import { NewThread } from './new-thread'
import { PaneContext } from './pane-context'
import {
  firstShown,
  newPath,
  type Panes,
  panes,
  type Spot,
  setPanes,
  spotKey,
  spotPath,
  swap,
  visit,
  without,
} from './panes'

/** Khung nào trỏ tới thread đã bị xóa hay bot không còn dùng được thì bỏ. */
function alive(conversations: Conversation[], { conversationId, topicId }: Spot): boolean {
  const room = conversations.find(({ id }) => id === conversationId)
  if (!room) return false
  return topicId === null || room.topics.some(({ id }) => id === topicId)
}

/** Chọn khung từ danh sách thì con trỏ vào ô nhập của nó. Bấm thẳng vào khung thì để yên, vì có thể đang bôi đen chữ. */
function Pane({
  active,
  many,
  onSelect,
  children,
}: {
  active: boolean
  many: boolean
  onSelect: () => void
  children: (quiet: boolean) => ReactNode
}) {
  const [quiet, setQuiet] = useState(!active)
  const byHand = useRef(false)
  useEffect(() => {
    if (!active) byHand.current = false
    setQuiet(!active || byHand.current)
  }, [active])
  const info = useMemo(() => ({ wide: true, active }), [active])
  const select = () => {
    if (active) return
    byHand.current = true
    onSelect()
  }
  return (
    <PaneContext value={info}>
      <div
        onPointerDownCapture={select}
        onFocusCapture={select}
        className={cx(
          'relative flex min-w-0 flex-1 border-line not-first:border-l',
          many &&
            active &&
            'z-1 before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-0.75 before:bg-accent',
        )}
      >
        {children(quiet)}
      </div>
    </PaneContext>
  )
}

/** Tối đa ba khung cạnh nhau. Khung đang chọn trùng với địa chỉ trang, nên nút quay lại vẫn đúng. */
export function WorkPanes({
  spot: asked,
  unsure,
  room,
  onBack,
  panelOpen,
  onTogglePanel,
  onOpenScreen,
}: {
  /** Nơi ghi trên địa chỉ trang. */
  spot: Spot
  /** Chưa chắc nơi đó là thread nào, cứ giữ khung đang chọn. */
  unsure: boolean
  /** Số khung vừa với bề ngang. */
  room: number
  onBack: (() => void) | undefined
  panelOpen: boolean
  onTogglePanel: () => void
  onOpenScreen: (() => void) | undefined
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const engine = useEngine()
  const conversations = useChat((state) => state.conversations)
  const saved = useStore(panes)
  const kept = saved.spots.find((item) => spotKey(item) === saved.active)
  const spot = unsure && kept?.conversationId === asked.conversationId ? kept : asked
  const now = useMemo<Panes>(() => {
    const { spots, active } = visit(saved, spot)
    return { active, spots: spots.filter((item) => alive(conversations, item)) }
  }, [saved, spot, conversations])
  // Chạy khi địa chỉ đổi, không chạy lại mỗi lần danh sách khung đổi
  const latest = useRef(now)
  latest.current = now
  useEffect(() => setPanes(latest.current), [spotKey(spot)])

  const from = useRef(0)
  from.current = firstShown(now, room, from.current)
  const shown = now.spots.slice(from.current, from.current + room)
  const many = shown.length > 1

  const places = JSON.stringify(shown.map((item) => [item.conversationId, item.topicId]).sort())
  useEffect(() => {
    const rooms: [string, string | null][] = JSON.parse(places)
    engine.show([...new Set(rooms.map(([id]) => id))])
    for (const [conversationId, topicId] of rooms) {
      void engine.openPlace({ conversationId, topicId, threadId: null })
    }
    return () => engine.show([])
  }, [engine, places])

  const select = (item: Spot) => {
    setPanes({ ...latest.current, active: spotKey(item) })
    // Đang xem file ở cột bên phải thì file vẫn mở khi bấm qua khung khác.
    const file = params.get('file')
    const search = file ? `?${new URLSearchParams({ file })}` : ''
    navigate(spotPath(item) + search, { replace: true })
  }
  const close = (item: Spot) => {
    const next = without(latest.current, spotKey(item))
    setPanes(next)
    const target = next.spots.find((other) => spotKey(other) === next.active)
    if (target) navigate(spotPath(target), { replace: true })
  }
  const started = (item: Spot, topicId: string) => {
    const thread = { conversationId: item.conversationId, topicId, fresh: false }
    if (latest.current.active === spotKey(item)) navigate(spotPath(thread), { replace: true })
    else setPanes(swap(latest.current, spotKey(item), thread))
  }

  return shown.map((item) => {
    const key = spotKey(item)
    const conversation = conversations.find(({ id }) => id === item.conversationId)
    if (!conversation) return null
    const closeButton = many && (
      <IconButton icon="close" label={t('work.closePane')} onClick={() => close(item)} />
    )
    return (
      <Pane key={key} active={key === now.active} many={many} onSelect={() => select(item)}>
        {(quiet) =>
          item.fresh ? (
            <NewThread
              conversation={conversation}
              inside={many}
              quiet={quiet}
              onBack={onBack}
              actions={closeButton}
              onStarted={(topicId) => started(item, topicId)}
            />
          ) : (
            <ThreadView
              conversation={conversation}
              topic={topicAt(conversation, item.topicId)}
              showBack={Boolean(onBack)}
              panelOpen={panelOpen}
              onTogglePanel={onTogglePanel}
              onOpenScreen={onOpenScreen}
              onNew={() => {
                setPanes({ ...latest.current, active: key })
                navigate(newPath(conversation.id))
              }}
              many={many}
              quiet={quiet}
              actions={closeButton}
            />
          )
        }
      </Pane>
    )
  })
}
