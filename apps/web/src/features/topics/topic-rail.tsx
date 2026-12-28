import { flipTopicSide, topicKey, topicSide } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import { cx, Icon, IconButton, useHold } from '@simple/ui-web'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { placePath } from '../../lib/paths'
import { Dots } from '../chat/activity-line'
import { useActivity } from '../chat/use-activity'
import { TopicDialog } from './topic-dialog'
import { TopicMenu } from './topic-menu'

const ITEM = 'relative flex shrink-0 items-center justify-center font-semibold'
const TALL =
  'min-h-16 w-full flex-col gap-1 rounded-2xl px-1 py-1.5 text-center text-[11px] leading-tight'
const FLAT = 'h-10 max-w-52 gap-2 rounded-full px-3.5 text-sm whitespace-nowrap'

function RailItem({
  conversation,
  topic,
  active,
  top,
}: {
  conversation: Conversation
  topic: Topic
  active: boolean
  top: boolean
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const gestures = useHold({ onHold: () => setOpen(true) })
  const { title, icon, unread, muted, pinned, closed } = topic
  const activity = useActivity({ conversationId: conversation.id, topicId: topicKey(topic) })
  useEffect(() => {
    if (active) button.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return (
    <li>
      <button
        ref={button}
        type="button"
        aria-current={active ? 'page' : undefined}
        aria-label={unread > 0 ? t('topic.unread', { name: title, count: unread }) : title}
        onClick={() =>
          navigate(placePath({ conversationId: conversation.id, topicId: topicKey(topic) }))
        }
        className={cx(
          ITEM,
          top ? FLAT : TALL,
          'holdable',
          active ? 'bg-selected text-accent' : 'text-muted hover:bg-hover',
        )}
        {...gestures}
      >
        <span className={cx('relative leading-none', top ? 'text-[18px]' : 'text-[24px]')}>
          {icon}
          {unread > 0 && (
            <span
              className={cx(
                top ? 'absolute -top-2 left-2.5' : 'absolute -top-1.5 left-4',
                'min-w-4.5 rounded-full px-1 text-[11px] leading-4.5 font-bold',
                muted ? 'bg-secondary text-muted' : 'bg-accent text-on-accent',
              )}
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
        <span className={top ? 'truncate' : 'line-clamp-2 w-full wrap-anywhere'}>{title}</span>
        {activity && (
          <span role="status" aria-label={activity} title={activity} className="-ml-1.5 flex">
            <Dots />
          </span>
        )}
        {(pinned || muted || closed) && (
          <span className="flex gap-0.5 opacity-70" aria-hidden="true">
            {pinned && <Icon name="pin" size={11} />}
            {muted && <Icon name="bellOff" size={11} />}
            {closed && <Icon name="lock" size={11} />}
          </span>
        )}
      </button>
      {open && (
        <TopicMenu
          conversation={conversation}
          topic={topic}
          anchor={button.current}
          onClose={() => setOpen(false)}
        />
      )}
    </li>
  )
}

/** Thanh topic: cột bên trái khung chat, hoặc hàng ngang dưới đầu khung chat. Giữ vào một topic để ghim, sửa, tắt báo. */
export function TopicRail({
  conversation,
  topics,
  current,
}: {
  conversation: Conversation
  topics: Topic[]
  current: Topic
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const canWrite = useMe().permissions.includes('chat.write')
  const [adding, setAdding] = useState(false)
  const top = useStore(topicSide, (state) => state.top)
  const { id } = conversation
  return (
    <nav
      aria-label={t('topic.list')}
      className={cx(
        'pane flex shrink-0 border-line p-1.5',
        top ? 'items-center gap-1 border-b sm:px-3' : 'w-19 flex-col gap-1 border-r pb-0',
      )}
    >
      <IconButton
        icon={top ? 'barLeft' : 'barTop'}
        label={t(top ? 'topic.toLeft' : 'topic.toTop')}
        onClick={flipTopicSide}
        className="mx-auto shrink-0"
      />
      <ul
        className={cx(
          'flex min-h-0 min-w-0 flex-1 gap-1 overscroll-contain',
          top
            ? 'overflow-x-auto [scrollbar-width:none]'
            : 'flex-col overflow-y-auto pb-[calc(6px+env(safe-area-inset-bottom))]',
        )}
      >
        {topics.map((topic) => (
          <RailItem
            key={topic.id}
            conversation={conversation}
            topic={topic}
            active={topic.id === current.id}
            top={top}
          />
        ))}
        {canWrite && (
          <li>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={cx(ITEM, top ? FLAT : TALL, 'text-muted hover:bg-hover')}
            >
              <Icon name="plus" size={top ? 18 : 22} />
              {t('topic.new')}
            </button>
          </li>
        )}
      </ul>
      {adding && (
        <TopicDialog
          conversationId={id}
          onClose={() => setAdding(false)}
          onCreated={(topic) => navigate(placePath({ conversationId: id, topicId: topic.id }))}
        />
      )}
    </nav>
  )
}
