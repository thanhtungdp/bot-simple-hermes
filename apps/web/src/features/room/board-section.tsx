import type { BoardItem, BoardKind } from '@simple/contracts'
import { momentLabel, previewOf, type Translate } from '@simple/i18n'
import { Button, cx, Icon, IconButton, type IconName, toast } from '@simple/ui-web'
import { useState } from 'react'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { messagePath } from '../../lib/paths'
import { useTask } from '../../lib/use-task'
import { ConfirmDialog } from '../settings/confirm-dialog'
import { BoardForm, type FormKind } from './board-form'
import { Section } from './section'

const NOTHING: never[] = []
export const BOARD_ICONS: Record<BoardKind, IconName> = {
  pin: 'pin',
  note: 'file',
  poll: 'poll',
  reminder: 'clock',
}
const KINDS: FormKind[] = ['reminder', 'note', 'poll']

export const pinPath = ({ conversationId, message }: BoardItem) =>
  message && messagePath({ ...message, conversationId })

/** Tin ghim hiện dạng chữ thường, bỏ các dấu định dạng. */
export const textOfPin = ({ text }: BoardItem, t: Translate) =>
  text ? previewOf({ text, files: [] }, t) : t('board.pinnedFile')

function Poll({ item }: { item: BoardItem }) {
  const { t } = useLocale()
  const me = useMe()
  const { busy, run } = useTask()
  const total = item.options.reduce((sum, { voters }) => sum + voters.length, 0)
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {item.options.map(({ text, voters }, index) => {
        const mine = voters.some(({ id }) => id === me.id)
        const names = voters.map(({ name }) => name).join(', ')
        const vote = () =>
          run(async () => {
            try {
              await api.vote(item.id, mine ? null : index)
            } catch (error) {
              toast(describeError(t, error))
            }
          })
        return (
          <button
            key={index}
            type="button"
            aria-pressed={mine}
            disabled={busy}
            title={names}
            onClick={vote}
            className={cx(
              'relative flex min-h-11 items-center justify-between gap-3 overflow-hidden rounded-xl border-[1.5px] bg-surface px-3 text-left',
              mine ? 'border-accent font-semibold' : 'border-line',
            )}
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 bg-selected"
              style={{ width: `${total ? (voters.length / total) * 100 : 0}%` }}
            />
            <span className="relative min-w-0 wrap-anywhere">{text}</span>
            <span className="relative shrink-0 font-semibold">{voters.length}</span>
          </button>
        )
      })}
    </div>
  )
}

function Item({ item, onRemove }: { item: BoardItem; onRemove: (() => void) | undefined }) {
  const { t, locale } = useLocale()
  const { kind, text, message, dueAt, done, createdBy } = item
  const path = pinPath(item)
  const author = message?.senderName ?? createdBy?.name
  const detail = dueAt
    ? `${momentLabel(dueAt, locale)}${done ? ` · ${t('board.reminded')}` : ''}`
    : author
  const body = (
    <>
      <span
        className={cx(
          'block wrap-anywhere',
          kind === 'poll' && 'font-semibold',
          kind === 'pin' && 'line-clamp-3',
        )}
      >
        {kind === 'pin' ? textOfPin(item, t) : text}
      </span>
      {detail && <span className="block text-[13px] text-muted">{detail}</span>}
    </>
  )
  return (
    <li className="rounded-2xl bg-row py-2 pr-1 pl-3">
      <div className="flex items-start gap-2">
        <span className="mt-1 text-accent">
          <Icon name={BOARD_ICONS[kind]} size={16} />
        </span>
        <div className={cx('min-w-0 flex-1', done && 'opacity-60')}>
          {path ? (
            <Link to={path} className="block hover:text-accent">
              {body}
            </Link>
          ) : (
            body
          )}
        </div>
        {onRemove && (
          <IconButton
            icon="close"
            label={t(kind === 'pin' ? 'board.unpin' : 'common.delete')}
            className="-my-1 text-muted"
            onClick={onRemove}
          />
        )}
      </div>
      {kind === 'poll' && (
        <div className="pr-2 pb-1">
          <Poll item={item} />
        </div>
      )}
    </li>
  )
}

/** Nhắc hẹn, ghi chú, bình chọn và tin ghim của cả nhóm. */
export function BoardSection({ conversationId }: { conversationId: string }) {
  const { t } = useLocale()
  const me = useMe()
  const items = useChat((state) => state.board[conversationId]) ?? NOTHING
  const [adding, setAdding] = useState<FormKind>()
  const [removing, setRemoving] = useState<BoardItem>()
  const canWrite = me.permissions.includes('chat.write')
  const isAdmin = me.permissions.includes('users.manage')

  const remove = async (item: BoardItem) => {
    try {
      await api.removeFromBoard(item.id)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <Section title={t('board.title')} icon="pin" count={items.length} startOpen>
      {canWrite && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {KINDS.map((kind) => (
            <Button
              key={kind}
              variant="secondary"
              icon={BOARD_ICONS[kind]}
              className="px-3.5 text-sm"
              onClick={() => setAdding(kind)}
            >
              {t(`board.${kind}`)}
            </Button>
          ))}
        </div>
      )}
      {items.length === 0 && <p className="text-sm text-muted">{t('board.empty')}</p>}
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => {
          const mine = item.kind === 'pin' || item.createdBy?.id === me.id || isAdmin
          const ask = () => (item.kind === 'pin' ? void remove(item) : setRemoving(item))
          return <Item key={item.id} item={item} onRemove={canWrite && mine ? ask : undefined} />
        })}
      </ul>
      {adding && (
        <BoardForm
          kind={adding}
          conversationId={conversationId}
          onClose={() => setAdding(undefined)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t('board.removeTitle')}
          body={removing.text}
          action={t('common.delete')}
          danger
          onConfirm={async () => {
            await remove(removing)
            setRemoving(undefined)
          }}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </Section>
  )
}
