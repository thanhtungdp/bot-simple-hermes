import type { Emoji, Message } from '@simple/contracts'
import { cx, toast } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { describeError } from '../../lib/describe-error'
import { hasReacted } from '../../store/message-reactions'

export function useToggleReaction(message: Message) {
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
export function ReactionChips({ message, after }: { message: Message; after?: ReactNode }) {
  const { t } = useLocale()
  const { id } = useMe()
  const toggle = useToggleReaction(message)
  const { reactions = [] } = message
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
              'h-7 min-w-9 rounded-full border-[1.5px] bg-surface px-2 text-sm font-semibold',
              mine ? 'border-accent text-accent' : 'border-line',
            )}
          >
            {emoji}
            {users.length > 1 && ` ${users.length}`}
          </button>
        )
      })}
      {after}
    </div>
  )
}

/**
 * Thả lại cảm xúc vừa dùng bằng một lần bấm. Chỉ dành cho máy có chuột, điện thoại thì giữ vào tin.
 * Tin chưa ai thả thì nút nằm đè lên góc, đã có thì đứng sau các cảm xúc.
 */
export function QuickReaction({ message, always }: { message: Message; always: boolean }) {
  const { t } = useLocale()
  const { id, permissions } = useMe()
  const emoji = useChat((state) => state.lastEmoji)
  const toggle = useToggleReaction(message)
  const { reactions = [] } = message
  if (!permissions.includes('chat.write') || hasReacted(reactions, emoji, id)) return null
  const name = t(`reaction.${emoji}`)
  return (
    <button
      type="button"
      aria-label={t('message.react', { name })}
      title={name}
      onClick={() => toggle(emoji)}
      className={cx(
        'grid size-7 place-items-center rounded-full border border-line bg-surface text-[13px] leading-none shadow-sm transition-[opacity,scale] select-none hover:scale-115 focus-visible:opacity-100 [@media(hover:none)]:hidden',
        reactions.length === 0 && 'absolute right-2 -bottom-3.5 z-10',
        !always && 'opacity-0 group-hover/row:opacity-100',
      )}
    >
      <span className="opacity-75">{emoji}</span>
    </button>
  )
}
