import type { BoardItem } from '@simple/contracts'
import { cx, Icon } from '@simple/ui-web'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { BOARD_ICONS, pinPath, textOfPin } from './board-section'

const ROW =
  'pane flex min-h-11 w-full shrink-0 items-center gap-2 border-b border-line px-4 text-left text-sm hover:text-accent'

/** Bình chọn mà mình chưa bỏ phiếu được ưu tiên, rồi tới tin ghim mới nhất. */
const pickOne = (items: BoardItem[], userId: string) =>
  items.find(
    ({ kind, options }) =>
      kind === 'poll' && !options.some(({ voters }) => voters.some(({ id }) => id === userId)),
  ) ?? items.find(({ kind }) => kind === 'pin')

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
  const item = useChat((state) => pickOne(state.board[conversationId] ?? [], me.id))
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
