import type { ForwardTarget } from '@simple/chat-core'
import { BotFace, cx, Icon } from '@simple/ui-web'
import { memo } from 'react'
import { useLocale } from '../../app/locale'
import { ConversationFace } from '../chat/conversation-face'
import { PersonFace } from '../people/person-face'

function Face({ item }: { item: ForwardTarget }) {
  if (item.kind === 'room') return <ConversationFace conversation={item.who} size={38} />
  if (item.kind === 'person') return <PersonFace id={item.id} name={item.name} size={38} />
  const { color, shape, avatar } = item.who
  return <BotFace color={color} shape={shape} avatar={avatar} size={38} />
}

function useDetail(item: ForwardTarget) {
  const { t } = useLocale()
  if (item.kind === 'agent') return item.who.role
  if (item.kind === 'person') return item.who.title
  const { kind, memberCount, agents, agent } = item.who
  return kind === 'channel'
    ? t('channel.size', { people: memberCount, bots: agents.length })
    : (agent?.role ?? t('person.direct'))
}

/** Một nơi nhận, bấm vào để chọn hoặc bỏ. */
export const TargetRow = memo(function TargetRow(props: {
  item: ForwardTarget
  on: boolean
  onToggle: (item: ForwardTarget) => void
}) {
  const { item, on, onToggle } = props
  const detail = useDetail(item)
  return (
    <li className="[contain-intrinsic-size:auto_56px] [content-visibility:auto]">
      <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-hover has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <input type="checkbox" className="sr-only" checked={on} onChange={() => onToggle(item)} />
        <Face item={item} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.name}</span>
          {detail && <span className="block truncate text-muted text-sm">{detail}</span>}
        </span>
        <span
          className={cx(
            'grid size-6 shrink-0 place-items-center rounded-full border-2',
            on ? 'border-accent bg-accent text-on-accent' : 'border-line',
          )}
        >
          {on && <Icon name="check" size={14} />}
        </span>
      </label>
    </li>
  )
})
