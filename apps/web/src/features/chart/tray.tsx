import {
  addSeat,
  boxAt,
  dropSeat,
  editSeat,
  type Holder,
  SEAT_HEIGHT,
  SEAT_WIDTH,
  unseated,
} from '@simple/chat-core'
import { cx, Icon } from '@simple/ui-web'
import { type ReactNode, type RefObject, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '../../app/locale'
import { useColumns } from '../../lib/use-media'
import { useChartEdit, useChartModel, useSay, useShownChart } from './chart-context'
import { HolderFace } from './holders'
import { Roster } from './roster'
import { SeatPicker } from './seat-picker'
import { type ChipTarget, useChipDrag } from './use-chip-drag'

/** Nhiều hơn thế này thì vuốt ngang tìm người rất mỏi, nên đổi sang danh sách có ô tìm. */
const ROW_MAX = 8

const CHIP =
  'flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface pr-4 pl-1.5 whitespace-nowrap'

/** Người và bot chưa có ghế. Kéo lên một ghế, kéo ra chỗ trống để thêm ghế mới, hoặc bấm để chọn ghế. */
export function Tray(props: {
  root: RefObject<HTMLElement | null>
  /** Nút đứng đầu hàng, thay cho tên hàng. */
  lead?: ReactNode
}) {
  const { root, lead } = props
  const { t } = useLocale()
  const chart = useShownChart()
  const { directory, app } = useChartModel()
  const say = useSay()
  const { edit, open } = useChartEdit()
  const columns = useColumns()
  const [picking, setPicking] = useState<Holder>()
  const [listed, setListed] = useState(false)
  const free = useMemo(() => unseated(directory, chart.seats), [chart, directory])

  const onDrop = (holderId: string, target: ChipTarget) => {
    const holder = directory.find(({ id }) => id === holderId)
    if (!holder) return
    if ('seatId' in target) {
      const seat = chart.seats.find(({ id }) => id === target.seatId)
      if (seat?.lead && holder.kind === 'bot') return say(t('chart.botLead'))
      edit((now) => editSeat(now, target.seatId, { holderId }))
      return
    }
    const { x, y } = target
    let added: string | null = null
    edit((now) => {
      const next = addSeat(now, boxAt(now, x, y), {
        title: holder.title || t('chart.newSeat'),
        holderId,
      })
      added = next.id
      return next.id ? dropSeat(next.chart, next.id, x - SEAT_WIDTH / 2, y - SEAT_HEIGHT / 2) : now
    })
    // Đang xếp một loạt người từ danh sách thì đừng mở chi tiết ghế chen ngang.
    if (!listed) open(added)
  }
  const { chip, lifted, ghost } = useChipDrag({ root, onDrop, scroll: listed ? 'y' : 'x' })
  const moving = directory.find(({ id }) => id === lifted)
  const grab = (holder: Holder) => ({
    type: 'button' as const,
    ...chip(holder.id),
    onClick: () => (app ? app.pick(holder.id) : setPicking(holder)),
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
  })

  // Người đang được kéo có thể vừa rời hàng này, nên hàng trống vẫn phải giữ tới khi thả.
  if (free.length === 0 && !moving && !lead) return null
  return (
    <>
      {listed ? (
        <Roster
          holders={free}
          grab={grab}
          lifted={lifted}
          // Màn hình hẹp thì danh sách che nửa sơ đồ, nên ẩn đi trong lúc kéo.
          hidden={Boolean(lifted) && columns < 3}
          onClose={() => setListed(false)}
        />
      ) : (
        <section
          aria-label={t('chart.unseated')}
          className={cx(
            'absolute bottom-(--chart-low) left-3 z-10 flex max-w-[min(560px,calc(100%-24px-var(--chart-tools,0px)))] items-center rounded-full border border-line bg-surface',
            'empty:hidden',
          )}
        >
          {lead}
          {free.length > ROW_MAX && (
            <button
              type="button"
              aria-label={`${t('chart.unseated')} (${free.length})`}
              onClick={() => setListed(true)}
              className={cx(
                'flex h-13 items-center gap-2.5 rounded-full pr-3 hover:bg-hover',
                lead ? 'pl-1.5' : 'pl-4',
              )}
            >
              {!lead && t('chart.unseated')}
              <span className="flex -space-x-2" aria-hidden>
                {free.slice(0, lead ? 2 : 3).map((holder) => (
                  <span key={holder.id} className="rounded-full ring-2 ring-surface">
                    <HolderFace holder={holder} size={30} />
                  </span>
                ))}
              </span>
              <span className="font-semibold">{free.length}</span>
              {!lead && <Icon name="chevronUp" size={18} />}
            </button>
          )}
          {free.length > 0 && free.length <= ROW_MAX && (
            <>
              {!lead && <h2 className="shrink-0 pl-4 text-sm text-muted">{t('chart.unseated')}</h2>}
              <div className="m-1 flex gap-1.5 overflow-x-auto overscroll-x-contain rounded-full">
                {free.map((holder) => (
                  <button
                    key={holder.id}
                    {...grab(holder)}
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
            </>
          )}
        </section>
      )}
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
        <SeatPicker
          holder={picking}
          onPick={(seatId) => onDrop(picking.id, { seatId })}
          onClose={() => setPicking(undefined)}
        />
      )}
    </>
  )
}
