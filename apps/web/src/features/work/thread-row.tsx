import type { BotThread, ThreadState } from '@simple/chat-core'
import { BotFace, cx, Icon, IconButton, Spinner, useHold } from '@simple/ui-web'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { TopicMenu } from '../topics/topic-menu'
import { addBeside, MAX_PANES, panes, type Spot, setPanes, spotKey, spotPath } from './panes'

/** Thẳng hàng với tên bot. Cột danh sách hẹp thì lùi vào ít hơn, để còn chỗ cho tên thread. */
export const INDENT = 'pl-12 max-[1179px]:min-[600px]:pl-5'

export function StateMark({ state }: { state: ThreadState }) {
  const { t } = useLocale()
  const label = t(`work.${state}`)
  if (state === 'old') return null
  if (state === 'wait') {
    return (
      <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-on-accent">
        {label}
      </span>
    )
  }
  if (state === 'queue') return <span className="shrink-0 text-[12px] text-muted">{label}</span>
  return (
    <span role="img" aria-label={label} title={label} className="grid size-5 place-items-center">
      {state === 'run' && <Spinner size={15} />}
      {state === 'done' && <span className="size-2.5 rounded-full bg-accent" />}
      {state === 'failed' && (
        <span className="text-danger">
          <Icon name="alert" size={16} />
        </span>
      )}
    </span>
  )
}

/** Một thread trong danh sách. Bấm là mở, bấm chuột phải hoặc giữ tay là ghim, đổi tên, xóa. */
export function ThreadRow({ thread, showBot }: { thread: BotThread; showBot: boolean }) {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const { conversation, topic, topicId, state } = thread
  const { agent } = conversation
  const spot: Spot = { conversationId: conversation.id, topicId, fresh: false }
  const key = spotKey(spot)
  const active = useStore(panes, (now) => now.active === key)
  const shown = useStore(panes, (now) => now.spots.some((item) => spotKey(item) === key))
  const canSplit = useStore(panes, ({ room }) => room > 1)
  const row = useRef<HTMLLIElement>(null)
  const [open, setOpen] = useState(false)
  const gestures = useHold({ onHold: () => setOpen(true) })
  const beside = () => {
    const { room, ...now } = panes.getState()
    setPanes(addBeside(now, spot, Math.min(room, MAX_PANES)))
    navigate(spotPath(spot))
  }
  return (
    <li ref={row} className="group/thread relative">
      <Link
        to={spotPath(spot)}
        aria-current={active ? 'page' : undefined}
        className={cx(
          'flex min-h-10 items-center gap-2 rounded-xl py-1.5 pr-2.5 holdable [@media(hover:none)]:pr-12 max-[599px]:min-h-12',
          showBot ? 'pl-3' : INDENT,
          active ? 'row-selected' : shown ? 'bg-secondary' : 'hover:bg-hover',
        )}
        onMouseEnter={() =>
          engine.history.peek({ conversationId: conversation.id, topicId, threadId: null })
        }
        {...gestures}
      >
        {showBot && agent && (
          <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} size={24} />
        )}
        <span
          className={cx(
            'min-w-0 flex-1 truncate text-sm',
            (active || state === 'wait' || state === 'done') && 'font-semibold',
          )}
        >
          {thread.title}
        </span>
        {topic.pinned && (
          <span className="text-muted">
            <Icon name="pin" size={12} />
          </span>
        )}
        <StateMark state={state} />
      </Link>
      <span className="absolute top-1/2 right-1 flex -translate-y-1/2 rounded-full opacity-0 group-focus-within/thread:opacity-100 group-hover/thread:bg-surface group-hover/thread:opacity-100 [@media(hover:none)]:opacity-100">
        {canSplit && !shown && (
          <IconButton
            icon="panel"
            label={t('work.beside')}
            onClick={beside}
            className="size-8! [&>svg]:size-4.5 [@media(hover:none)]:hidden"
          />
        )}
        <IconButton
          icon="more"
          label={t('work.actions', { name: thread.title })}
          aria-haspopup="menu"
          onClick={() => setOpen(true)}
          className="size-8! text-muted! [&>svg]:size-4.5 [@media(hover:none)]:size-11!"
        />
      </span>
      {open && (
        <TopicMenu
          conversation={conversation}
          topic={topic}
          anchor={row.current}
          onClose={() => setOpen(false)}
        />
      )}
    </li>
  )
}
