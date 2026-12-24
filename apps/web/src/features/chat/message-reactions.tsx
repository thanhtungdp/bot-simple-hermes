import type { Emoji, Message } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import { cx, IconButton, Popover, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { describeError } from '../../lib/describe-error'
import { hasReacted } from '../../store/message-reactions'

function useToggle(message: Message) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  return async (emoji: Emoji) => {
    try {
      await engine.reactions.toggle(message, emoji, { id: me.id, name: me.name })
    } catch (error) {
      toast(describeError(t, error))
    }
  }
}

/** Các cảm xúc đã có, nằm ngay dưới tin. Bấm vào để thả cùng hoặc gỡ. */
export function ReactionChips({ message }: { message: Message }) {
  const { t } = useLocale()
  const { id } = useMe()
  const toggle = useToggle(message)
  const { reactions = [] } = message
  if (reactions.length === 0) return null
  return (
    <div className="relative -mt-1.5 flex flex-wrap gap-1 px-2.5">
      {reactions.map(({ emoji, users }) => {
        const mine = hasReacted(reactions, emoji, id)
        const names = users.map((user) => (user.id === id ? t('chat.you') : user.name)).join(', ')
        return (
          <button
            key={emoji}
            type="button"
            aria-pressed={mine}
            aria-label={`${t(`reaction.${emoji}`)}: ${names}`}
            title={names}
            onClick={() => toggle(emoji)}
            className={cx(
              'h-8 min-w-11 rounded-full border-[1.5px] bg-surface px-2.5 text-sm font-semibold',
              mine ? 'border-accent text-accent' : 'border-line',
            )}
          >
            {emoji} {users.length}
          </button>
        )
      })}
    </div>
  )
}

export function ReactButton({ message }: { message: Message }) {
  const { t } = useLocale()
  const { id } = useMe()
  const toggle = useToggle(message)
  const [open, setOpen] = useState(false)
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      label={t('reaction.add')}
      trigger={
        <IconButton
          icon="smile"
          label={t('reaction.add')}
          className={cx(
            // Điện thoại hẹp: vùng chạm vẫn 44px nhưng lấn vào lề, để dành chỗ cho tin nhắn.
            'text-muted transition-opacity focus-visible:opacity-100 max-sm:-mx-2',
            open
              ? 'opacity-100'
              : 'opacity-0 group-hover/row:opacity-100 [@media(hover:none)]:opacity-55',
          )}
        />
      }
    >
      <div className="flex">
        {REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={t(`reaction.${emoji}`)}
            aria-pressed={hasReacted(message.reactions ?? [], emoji, id)}
            title={t(`reaction.${emoji}`)}
            onClick={() => {
              setOpen(false)
              void toggle(emoji)
            }}
            className="grid size-11 place-items-center rounded-full text-[22px] hover:bg-hover aria-pressed:bg-selected"
          >
            {emoji}
          </button>
        ))}
      </div>
    </Popover>
  )
}
