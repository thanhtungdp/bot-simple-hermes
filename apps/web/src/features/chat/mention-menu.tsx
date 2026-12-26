import type { Conversation, Mentionable } from '@simple/contracts'
import { BotFace, cx } from '@simple/ui-web'
import { memo, useCallback, useEffect, useRef } from 'react'
import { useLocale } from '../../app/locale'
import { PersonFace } from '../people/person-face'

const Option = memo(function Option(props: {
  id: string
  option: Mentionable
  look: Conversation['agents'][number] | undefined
  active: boolean
  onPick: (target: Mentionable) => void
}) {
  const { id, option, look, active, onPick } = props
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest' })
  }, [active])
  return (
    <div
      ref={row}
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={active}
      // Giữ con trỏ ở ô nhập, để bàn phím điện thoại không bị đóng lại.
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => onPick(option)}
      onKeyDown={undefined}
      // Nhóm đông: trình duyệt chỉ vẽ những dòng đang thấy.
      className={cx(
        'flex h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 [contain-intrinsic-size:auto_44px] [content-visibility:auto]',
        active ? 'bg-hover' : 'hover:bg-hover',
      )}
    >
      {look ? (
        <BotFace color={look.color} shape={look.shape} avatar={look.avatar} size={30} />
      ) : (
        <PersonFace id={option.id} name={option.name} size={30} />
      )}
      <span className="truncate font-semibold">{option.name}</span>
      {look && <span className="truncate text-sm text-muted">{look.role}</span>}
    </div>
  )
})

export function MentionMenu(props: {
  id: string
  conversation: Conversation
  options: Mentionable[]
  active: number
  onPick: (target: Mentionable) => void
}) {
  const { t } = useLocale()
  const { id, conversation, options, active, onPick } = props
  const latest = useRef(onPick)
  useEffect(() => {
    latest.current = onPick
  })
  const pick = useCallback((target: Mentionable) => latest.current(target), [])
  if (options.length === 0) return null
  return (
    <div
      id={id}
      role="listbox"
      aria-label={t('mention.label')}
      className="absolute inset-x-0 bottom-full z-10 mb-2 max-h-72 animate-pop overflow-y-auto overscroll-contain rounded-[18px] border border-line bg-surface p-1.5 shadow-pop"
    >
      {options.map((option, index) => (
        <Option
          key={option.id}
          id={`${id}-${index}`}
          option={option}
          look={conversation.agents.find((agent) => agent.id === option.id)}
          active={index === active}
          onPick={pick}
        />
      ))}
    </div>
  )
}
