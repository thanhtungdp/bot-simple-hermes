import type { Emoji, Message } from '@simple/contracts'
import { cx, toast } from '@simple/ui-web'
import { useEngine } from '../../app/chat-provider'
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
export function ReactionChips({ message }: { message: Message }) {
  const { t } = useLocale()
  const { id } = useMe()
  const toggle = useToggleReaction(message)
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
              'h-7 min-w-9 rounded-full border-[1.5px] bg-surface px-2 text-sm font-semibold',
              mine ? 'border-accent text-accent' : 'border-line',
            )}
          >
            {emoji}
            {users.length > 1 && ` ${users.length}`}
          </button>
        )
      })}
    </div>
  )
}
