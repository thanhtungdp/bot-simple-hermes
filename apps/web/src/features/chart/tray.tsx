import {
  addSeat,
  boxAt,
  boxName,
  dropSeat,
  editSeat,
  SEAT_HEIGHT,
  SEAT_WIDTH,
} from '@simple/chat-core'
import { cx, Dialog, toast } from '@simple/ui-web'
import { type RefObject, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '../../app/locale'
import { useChartEdit, useShownChart } from './chart-context'
import { type Holder, HolderFace, useDirectory } from './holders'
import { type ChipTarget, useChipDrag } from './use-chip-drag'

const CHIP =
  'flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface pr-4 pl-1.5 whitespace-nowrap'

/** Người và bot chưa có ghế. Kéo lên một ghế, kéo ra chỗ trống để thêm ghế mới, hoặc bấm để chọn ghế. */
export function Tray({ root }: { root: RefObject<HTMLElement | null> }) {
  const { t } = useLocale()
  const chart = useShownChart()
  const directory = useDirectory()
  const { edit, open } = useChartEdit()
  const [picking, setPicking] = useState<Holder>()
  const free = useMemo(() => {
    const seated = new Set(chart.seats.map(({ holderId }) => holderId))
    return directory.filter(({ id }) => !seated.has(id))
  }, [chart, directory])

  const onDrop = (holderId: string, target: ChipTarget) => {
    const holder = directory.find(({ id }) => id === holderId)
    if (!holder) return
    if ('seatId' in target) {
      const seat = chart.seats.find(({ id }) => id === target.seatId)
      if (seat?.lead && holder.kind === 'bot') return toast(t('chart.botLead'))
      edit((now) => editSeat(now, target.seatId, { holderId }))
      return
    }
    const { x, y } = target
    let added: string | null = null
    edit((now) => {
      const next = addSeat(now, boxAt(now, x, y), { title: t('chart.newSeat'), holderId })
      added = next.id
      return next.id ? dropSeat(next.chart, next.id, x - SEAT_WIDTH / 2, y - SEAT_HEIGHT / 2) : now
    })
    open(added)
  }
  const { chip, lifted, ghost } = useChipDrag({ root, onDrop })
  const moving = directory.find(({ id }) => id === lifted)
  const seats = chart.seats.filter(
    ({ holderId, lead }) => !holderId && !(lead && picking?.kind === 'bot'),
  )

  // Người đang được kéo có thể vừa rời hàng này, nên hàng trống vẫn phải giữ tới khi thả.
  if (free.length === 0 && !moving) return null
  return (
    <section
      aria-label={t('chart.unseated')}
      className="absolute bottom-3 left-3 z-10 flex max-w-[min(560px,calc(100%-24px))] items-center gap-2 rounded-3xl border border-line bg-surface p-1.5 pl-4"
    >
      <h2 className="shrink-0 text-sm text-muted">{t('chart.unseated')}</h2>
      <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain">
        {free.map((holder) => (
          <button
            key={holder.id}
            type="button"
            {...chip(holder.id)}
            onClick={() => setPicking(holder)}
            onContextMenu={(event) => event.preventDefault()}
            className={cx(
              CHIP,
              'cursor-grab touch-pan-x select-none hover:bg-hover',
              lifted === holder.id && 'opacity-40',
            )}
          >
            <HolderFace holder={holder} size={32} />
            {holder.name}
          </button>
        ))}
      </div>
      {moving &&
        createPortal(
          <div
            ref={ghost}
            className={cx(CHIP, 'pointer-events-none fixed top-0 left-0 z-50 shadow-pop')}
          >
            <HolderFace holder={moving} size={32} />
            {moving.name}
          </div>,
          document.body,
        )}
      {picking && (
        <Dialog
          open
          title={t('chart.pickSeat', { name: picking.name })}
          onClose={() => setPicking(undefined)}
          closeLabel={t('common.close')}
        >
          {seats.length === 0 && <p className="text-muted">{t('chart.noEmptySeat')}</p>}
          <ul className="-mx-3">
            {seats.map((seat) => (
              <li key={seat.id}>
                <button
                  type="button"
                  onClick={() => {
                    onDrop(picking.id, { seatId: seat.id })
                    setPicking(undefined)
                  }}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-hover"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{seat.title}</span>
                  <span className="max-w-1/2 truncate text-sm text-muted">
                    {boxName(chart, seat) || t('chart.placeNone')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </section>
  )
}
