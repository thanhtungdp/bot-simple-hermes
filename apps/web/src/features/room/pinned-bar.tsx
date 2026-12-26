import { boardHighlight, pinsOf, textOfPin } from '@simple/chat-core'
import { Icon } from '@simple/ui-web'
import { useState } from 'react'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { BOARD_ICONS, pinPath } from './board-section'
import { PinPanel } from './pin-panel'

const ROW =
  'flex min-h-11 min-w-0 flex-1 items-center gap-2 px-4 text-left text-sm hover:text-accent'

export function PinnedBar({
  conversationId,
  onOpen,
}: {
  conversationId: string
  /** Mở bảng thông tin. Không có khi bảng đang mở sẵn. */
  onOpen: (() => void) | undefined
}) {
  const { t } = useLocale()
  const me = useMe()
  const item = useChat((state) => boardHighlight(state.board[conversationId] ?? [], me.id))
  const pins = useChat((state) => pinsOf(state.board[conversationId]).length)
  const [open, setOpen] = useState(false)
  if (!item) return null
  const path = pinPath(item)
  const body = (
    <>
      <span className="text-accent">
        <Icon name={BOARD_ICONS[item.kind]} size={16} />
      </span>
      <span className="min-w-0 flex-1 truncate">
        <span className="font-semibold">
          {item.message?.senderName ?? t('board.poll')}
          {': '}
        </span>
        {item.kind === 'pin' ? textOfPin(item, t) : item.text}
      </span>
    </>
  )
  return (
    <div className="relative z-20 shrink-0">
      <div className="pane flex border-b border-line">
        {path ? (
          <Link to={path} className={ROW}>
            {body}
          </Link>
        ) : (
          <button type="button" disabled={!onOpen} onClick={onOpen} className={ROW}>
            {body}
            {onOpen && <span className="font-semibold text-accent">{t('board.vote')}</span>}
          </button>
        )}
        {pins > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={t('board.pinsOpen', { count: pins })}
            title={t('board.pinsOpen', { count: pins })}
            onClick={() => setOpen(true)}
            className="flex min-h-11 min-w-11 items-center justify-center gap-1 px-3 text-sm font-semibold text-muted hover:text-accent"
          >
            {pins > 1 && pins}
            <Icon name="chevronDown" size={16} />
          </button>
        )}
      </div>
      {open && <PinPanel conversationId={conversationId} onClose={() => setOpen(false)} />}
    </div>
  )
}
