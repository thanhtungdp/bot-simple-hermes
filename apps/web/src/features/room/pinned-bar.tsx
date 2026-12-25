import { boardHighlight } from '@simple/chat-core'
import { cx, Icon } from '@simple/ui-web'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { BOARD_ICONS, pinPath, textOfPin } from './board-section'

const ROW =
  'pane flex min-h-11 w-full shrink-0 items-center gap-2 border-b border-line px-4 text-left text-sm hover:text-accent'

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
  if (path) {
    return (
      <Link to={path} className={ROW}>
        {body}
      </Link>
    )
  }
  return (
    <button type="button" disabled={!onOpen} onClick={onOpen} className={cx(ROW)}>
      {body}
      {onOpen && <span className="font-semibold text-accent">{t('board.vote')}</span>}
    </button>
  )
}
