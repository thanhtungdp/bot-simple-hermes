import { quoteOf } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { cx, Icon, IconButton, useHold } from '@simple/ui-web'
import { type ReactNode, useRef, useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { MessageMenu } from './message-menu'

const ACTION = 'size-8! bg-surface/80 text-muted hover:text-accent [&>svg]:size-4.5'

/**
 * Giữ tay hoặc bấm chuột phải vào tin để mở bảng, vuốt ngang để trả lời. Tin nhắn vì vậy không cần
 * nút nào ở cạnh. Máy tính có thêm hai nút hiện khi rê chuột, điện thoại chỉ trình đọc màn hình thấy.
 */
export function MessageGestures({
  message,
  mine,
  canThread,
  draftKey,
  children,
}: {
  message: Message
  mine: boolean
  canThread: boolean
  /** Ô nhập sẽ nhận tin được trích dẫn, theo `placeKey`. */
  draftKey: string
  children: (action: ReactNode) => ReactNode
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const canReply = useMe().permissions.includes('chat.write')
  const row = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const reply = () => engine.drafts.setQuote(draftKey, quoteOf(message))
  const gestures = useHold({
    onHold: () => setOpen(true),
    onSwipe: canReply ? reply : undefined,
    sliding: row,
  })
  const action = (
    <span
      className={cx(
        'flex shrink-0 gap-1 px-1.5 select-none focus-within:opacity-100 [@media(hover:none)]:sr-only',
        mine && 'flex-row-reverse',
        open ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100',
      )}
    >
      {canReply && (
        <IconButton icon="reply" label={t('message.reply')} onClick={reply} className={ACTION} />
      )}
      <IconButton
        icon="more"
        label={t('message.actions')}
        onClick={() => setOpen(true)}
        className={ACTION}
      />
    </span>
  )
  return (
    <div ref={row} data-message={message.id} className="group/row relative holdable" {...gestures}>
      <span
        aria-hidden="true"
        className={cx(
          'pointer-events-none absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-secondary text-accent opacity-(--swipe,0)',
          mine ? 'right-1 translate-x-14' : 'left-1 -translate-x-14',
        )}
      >
        <Icon name="reply" size={18} />
      </span>
      {children(action)}
      {open && (
        <MessageMenu
          message={message}
          anchor={row.current?.querySelector('[data-bubble]') ?? null}
          mine={mine}
          canThread={canThread}
          onReply={reply}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}
