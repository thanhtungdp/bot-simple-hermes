import type { Message } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import { cx, Icon, IconButton, type IconName, Popover, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { copyText } from '../../lib/copy'
import { describeError } from '../../lib/describe-error'
import { hasReacted } from '../../store/message-reactions'
import { useToggleReaction } from './message-reactions'

function Action(props: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="flex min-h-11 w-full items-center gap-3 rounded-full px-4 text-left hover:bg-hover"
    >
      <span className="text-muted">
        <Icon name={props.icon} size={18} />
      </span>
      {props.label}
    </button>
  )
}

/** Nút cạnh mỗi tin: thả cảm xúc, ghim cho cả nhóm, dịch. */
export function MessageActions({ message }: { message: Message }) {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const toggle = useToggleReaction(message)
  const [open, setOpen] = useState(false)
  const { id, conversationId, text } = message
  const pinned = useChat((state) =>
    state.board[conversationId]?.find((item) => item.message?.id === id),
  )
  const translated = useChat((state) => state.translations[`${id}:${locale}`] !== undefined)

  // Chỉ có nghĩa với tin mở đầu chủ đề, trong kênh có bot.
  const inBotChannel = useChat((state) =>
    state.conversations.some(
      (item) => item.id === conversationId && item.kind === 'channel' && item.agents.length > 0,
    ),
  )
  const canCopyThread =
    inBotChannel && !message.threadId && me.permissions.includes('agents.manage')

  const act = (task: () => Promise<unknown>) => async () => {
    setOpen(false)
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      label={t('message.actions')}
      trigger={
        <IconButton
          icon="smile"
          label={t('message.actions')}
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
            aria-pressed={hasReacted(message.reactions ?? [], emoji, me.id)}
            title={t(`reaction.${emoji}`)}
            onClick={act(() => toggle(emoji))}
            className="grid size-11 place-items-center rounded-full text-[22px] hover:bg-hover aria-pressed:bg-selected"
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="mt-1 border-t border-line pt-1">
        {me.permissions.includes('chat.write') && (
          <Action
            icon="pin"
            label={t(pinned ? 'board.unpin' : 'board.pin')}
            onClick={act(() =>
              pinned
                ? api.removeFromBoard(pinned.id)
                : api.addToBoard(conversationId, { kind: 'pin', messageId: id }),
            )}
          />
        )}
        {canCopyThread && (
          <Action
            icon="key"
            label={t('token.copyThread')}
            onClick={act(() =>
              copyText(t, String(message.seq), t('token.threadCopied', { id: message.seq })),
            )}
          />
        )}
        {text && (
          <Action
            icon="translate"
            label={t(translated ? 'translate.hide' : 'translate.one')}
            onClick={act(async () =>
              translated
                ? engine.translator.hide(id, locale)
                : engine.translator.translate(message, locale),
            )}
          />
        )}
      </div>
    </Popover>
  )
}
