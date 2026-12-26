import { api, describeError, hasReacted } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import { type HoldAction, HoldMenu, toast } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { copyText } from '../../lib/copy'
import { placePath } from '../../lib/paths'
import { useToggleReaction } from './message-reactions'

function EmojiRow({ message, onPick }: { message: Message; onPick: () => void }) {
  const { t } = useLocale()
  const me = useMe()
  const toggle = useToggleReaction(message)
  return REACTIONS.map((emoji) => (
    <button
      key={emoji}
      type="button"
      aria-label={t(`reaction.${emoji}`)}
      aria-pressed={hasReacted(message.reactions ?? [], emoji, me.id)}
      title={t(`reaction.${emoji}`)}
      onClick={() => {
        onPick()
        void toggle(emoji)
      }}
      className="grid size-11 place-items-center rounded-full text-[24px] transition-transform hover:bg-hover active:scale-125 aria-pressed:bg-selected"
    >
      {emoji}
    </button>
  ))
}

/** Mở khi giữ vào một tin: thả cảm xúc, trả lời, sao chép, và những việc ít dùng hơn. */
export function MessageMenu({
  message,
  anchor,
  mine,
  canThread,
  onReply,
  onClose,
}: {
  message: Message
  anchor: Element | null
  mine: boolean
  /** Tin nằm ở luồng chính thì mở được luồng trả lời riêng. */
  canThread: boolean
  onReply: () => void
  onClose: () => void
}) {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const navigate = useNavigate()
  const { id, conversationId, text, seq } = message
  const pinned = useChat((state) =>
    state.board[conversationId]?.find((item) => item.message?.id === id),
  )
  // Bình luận của một dòng dữ liệu không có bảng tin để ghim vào.
  const pins = useChat((state) => !state.rooms[conversationId])
  const translated = useChat((state) => state.translations[`${id}:${locale}`] !== undefined)
  // Mã luồng dùng để nhắn tự động bằng token của bot.
  const postable = useChat((state) =>
    state.conversations.some(({ id, agents }) => id === conversationId && agents.length > 0),
  )
  const canWrite = me.permissions.includes('chat.write')

  const act = (task: () => unknown) => async () => {
    onClose()
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const actions: (HoldAction | false)[] = [
    canWrite && { icon: 'reply', label: t('message.reply'), onClick: act(onReply) },
    canThread && {
      icon: 'thread',
      label: t('message.inThread'),
      onClick: act(() => navigate(placePath({ conversationId, threadId: id }))),
    },
    text !== '' && {
      icon: 'copy',
      label: t('message.copy'),
      onClick: act(() => copyText(t, text, t('message.copied'))),
    },
    canWrite &&
      pins && {
        icon: 'pin',
        label: t(pinned ? 'board.unpin' : 'board.pin'),
        onClick: act(() =>
          pinned
            ? api.removeFromBoard(pinned.id)
            : api.addToBoard(conversationId, { kind: 'pin', messageId: id }),
        ),
      },
    text !== '' && {
      icon: 'translate',
      label: t(translated ? 'translate.hide' : 'translate.one'),
      onClick: act(() =>
        translated
          ? engine.translator.hide(id, locale)
          : engine.translator.translate(message, locale),
      ),
    },
    canThread &&
      postable &&
      me.permissions.includes('agents.manage') && {
        icon: 'key',
        label: t('token.copyThread'),
        onClick: act(() => copyText(t, String(seq), t('token.threadCopied', { id: seq }))),
      },
  ]
  return (
    <HoldMenu
      label={t('message.actions')}
      moreLabel={t('message.more')}
      anchor={anchor}
      align={mine ? 'end' : 'start'}
      top={canWrite && <EmojiRow message={message} onPick={onClose} />}
      actions={actions.filter((action) => action !== false)}
      onClose={onClose}
    />
  )
}
