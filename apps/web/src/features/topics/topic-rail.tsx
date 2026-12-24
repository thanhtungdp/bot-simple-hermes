import type { Conversation, Topic } from '@simple/contracts'
import { cx, Icon, useHold } from '@simple/ui-web'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { placePath } from '../../lib/paths'
import { topicKey } from '../../store/topics'
import { Dots } from '../chat/activity-line'
import { useActivity } from '../chat/use-activity'
import { TopicDialog } from './topic-dialog'
import { TopicMenu } from './topic-menu'

const ITEM =
  'relative flex min-h-16 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-center text-[11px] leading-tight font-semibold'

function RailItem({
  conversation,
  topic,
  active,
}: {
  conversation: Conversation
  topic: Topic
  active: boolean
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const gestures = useHold({ onHold: () => setOpen(true) })
  const { title, icon, unread, muted, pinned, closed } = topic
  const activity = useActivity({ conversationId: conversation.id, topicId: topicKey(topic) })
  useEffect(() => {
    if (active) button.current?.scrollIntoView({ block: 'nearest' })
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
          'holdable',
          active ? 'bg-selected text-accent' : 'text-muted hover:bg-hover',
        )}
        {...gestures}
      >
        <span className="relative text-[24px] leading-none">
          {icon}
          {unread > 0 && (
            <span
              className={cx(
                'absolute -top-1.5 left-4 min-w-4.5 rounded-full px-1 text-[11px] leading-4.5 font-bold',
                muted ? 'bg-secondary text-muted' : 'bg-accent text-on-accent',
              )}
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
        <span className="line-clamp-2 w-full wrap-anywhere">{title}</span>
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

/** Cột topic nằm bên trái khung chat. Giữ vào một topic để ghim, sửa, tắt báo. */
export function TopicRail({
  conversation,
  current,
}: {
  conversation: Conversation
  current: Topic
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const canWrite = useMe().permissions.includes('chat.write')
  const [adding, setAdding] = useState(false)
  const { id, topics } = conversation
  return (
    <nav
      aria-label={t('topic.list')}
      className="pane w-19 shrink-0 overflow-y-auto overscroll-contain border-r border-line p-1.5 pb-[calc(6px+env(safe-area-inset-bottom))]"
    >
      <ul className="flex flex-col gap-1">
        {topics.map((topic) => (
          <RailItem
            key={topic.id}
            conversation={conversation}
            topic={topic}
            active={topic.id === current.id}
          />
        ))}
        {canWrite && (
          <li>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={cx(ITEM, 'text-muted hover:bg-hover')}
            >
              <Icon name="plus" size={22} />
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
