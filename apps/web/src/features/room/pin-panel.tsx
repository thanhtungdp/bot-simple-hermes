import { api, contentUrl, describeError, lookOf, moved, pinsOf, textOfPin } from '@simple/chat-core'
import type { BoardItem } from '@simple/contracts'
import { cx, FileIcon, Icon, IconButton, toast } from '@simple/ui-web'
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { pinPath } from './board-section'

/** Mọi dòng cao bằng nhau, để kéo sắp xếp tính được chỗ mà không phải đo. */
const ROW = 60
const FOOT = 'flex min-h-11 items-center gap-1.5 px-4 text-sm font-semibold text-accent'

function Words({ item }: { item: BoardItem }) {
  const { t } = useLocale()
  const { message, createdBy } = item
  const file = message?.files?.[0]
  const picture = file?.mime.startsWith('image/') ? file : undefined
  const name = message?.senderName ?? createdBy?.name
  return (
    <>
      <span className="flex w-6 shrink-0 justify-center text-accent">
        {file && !picture ? (
          <FileIcon {...lookOf(file)} size={26} />
        ) : (
          <Icon name={picture ? 'image' : 'thread'} size={20} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{textOfPin(item, t)}</span>
        {name && (
          <span className="block truncate text-[13px] text-muted">{t('board.from', { name })}</span>
        )}
      </span>
      {picture && (
        <img
          src={contentUrl(picture.id, picture.hasPreview ? '?preview=true' : '')}
          alt=""
          loading="lazy"
          draggable={false}
          className="size-10 shrink-0 rounded-lg object-cover"
        />
      )}
    </>
  )
}

interface Held {
  id: string
  /** Chỗ của dòng lúc bắt đầu kéo, và quãng đã kéo. */
  from: number
  startY: number
  by: number
}

function Sorter(props: {
  pins: BoardItem[]
  onSort: (ids: string[]) => void
  onRemove: (id: string) => void
}) {
  const { pins, onSort, onRemove } = props
  const { t } = useLocale()
  const [held, setHeld] = useState<Held>()
  const last = pins.length - 1
  const placeOf = ({ from, by }: Held) => Math.min(Math.max(from + Math.round(by / ROW), 0), last)
  const to = held && placeOf(held)
  const ids = pins.map(({ id }) => id)

  const drop = () => {
    if (held && to !== undefined && to !== held.from) onSort(moved(ids, held.from, to))
    setHeld(undefined)
  }
  const offset = (id: string, index: number) => {
    if (!held || to === undefined) return 0
    if (held.id === id) return Math.min(Math.max(held.by, -index * ROW), (last - index) * ROW)
    if (index > held.from && index <= to) return -ROW
    return index < held.from && index >= to ? ROW : 0
  }
  const grab = (event: PointerEvent, id: string, from: number) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setHeld({ id, from, startY: event.clientY, by: 0 })
  }
  const step = (event: KeyboardEvent, from: number) => {
    const next = from + (event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0)
    if (next === from) return
    event.preventDefault()
    if (next >= 0 && next <= last) onSort(moved(ids, from, next))
  }
  return pins.map((item, index) => (
    <li
      key={item.id}
      className={cx(
        'relative flex items-center gap-2 bg-surface pl-1',
        held?.id === item.id ? 'z-10 shadow-pop' : held && 'transition-transform duration-150',
      )}
      style={{ height: ROW, transform: `translateY(${offset(item.id, index)}px)` }}
    >
      <IconButton
        icon="close"
        label={t('board.unpin')}
        className="text-muted"
        onClick={() => onRemove(item.id)}
      />
      <Words item={item} />
      <button
        type="button"
        aria-label={t('board.drag')}
        title={t('board.drag')}
        className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
        onPointerDown={(event) => grab(event, item.id, index)}
        onPointerMove={(event) => held && setHeld({ ...held, by: event.clientY - held.startY })}
        onPointerUp={drop}
        onPointerCancel={() => setHeld(undefined)}
        onKeyDown={(event) => step(event, index)}
      >
        <Icon name="grip" size={20} />
      </button>
    </li>
  ))
}

/** Mọi tin đã ghim, nổi trên khung chat ngay chỗ thanh ghim. Bấm một tin là nhảy tới tin đó. */
export function PinPanel(props: { conversationId: string; onClose: () => void }) {
  const { conversationId, onClose } = props
  const { t } = useLocale()
  const engine = useEngine()
  const canWrite = useMe().permissions.includes('chat.write')
  const items = useChat((state) => state.board[conversationId])
  const pins = useMemo(() => pinsOf(items), [items])
  const [editing, setEditing] = useState(false)
  const none = pins.length === 0

  useEffect(() => {
    if (none) return onClose()
    const onKey = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [none, onClose])

  const act = async (task: () => Promise<unknown>) => {
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-label={t('common.close')}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-overlay"
      />
      <section
        aria-label={t('board.pins')}
        className="absolute inset-x-2 top-1 mx-auto flex max-h-[70dvh] max-w-xl animate-pop flex-col overflow-hidden rounded-[18px] border border-line bg-surface shadow-pop"
      >
        <h3 className="px-4 py-3 font-semibold">{t('board.pins')}</h3>
        <ul className="min-h-0 overflow-y-auto overscroll-contain">
          {editing ? (
            <Sorter
              pins={pins}
              onSort={(ids) => void act(() => engine.board.reorder(conversationId, ids))}
              onRemove={(id) => void act(() => api.removeFromBoard(id))}
            />
          ) : (
            pins.map((item) => (
              <li key={item.id}>
                <Link
                  to={pinPath(item) ?? ''}
                  onClick={onClose}
                  className="flex items-center gap-3 px-4 hover:bg-hover"
                  style={{ height: ROW }}
                >
                  <Words item={item} />
                </Link>
              </li>
            ))
          )}
        </ul>
        <div className="flex justify-between border-t border-line">
          {canWrite ? (
            <button type="button" onClick={() => setEditing(!editing)} className={FOOT}>
              {t(editing ? 'board.sortDone' : 'board.sort')}
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={onClose} className={FOOT}>
            {t('board.fold')}
            <Icon name="chevronUp" size={16} />
          </button>
        </div>
      </section>
    </>
  )
}
