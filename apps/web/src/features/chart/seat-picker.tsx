import { boxName } from '@simple/chat-core'
import { Dialog } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useShownChart } from './chart-context'
import type { Holder } from './holders'

/** Bấm vào một người chưa có ghế thì chọn một ghế trống cho họ. */
export function SeatPicker(props: {
  holder: Holder
  onPick: (seatId: string) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const { holder, onPick, onClose } = props
  const chart = useShownChart()
  const seats = chart.seats.filter(
    ({ holderId, lead }) => !holderId && !(lead && holder.kind === 'bot'),
  )
  return (
    <Dialog
      open
      title={t('chart.pickSeat', { name: holder.name })}
      onClose={onClose}
      closeLabel={t('common.close')}
    >
      {seats.length === 0 && <p className="text-muted">{t('chart.noEmptySeat')}</p>}
      <ul className="-mx-3">
        {seats.map((seat) => (
          <li key={seat.id}>
            <button
              type="button"
              onClick={() => {
                onPick(seat.id)
                onClose()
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
  )
}
