import type { SpeedItem } from '@simple/contracts'
import { formatNumber } from '@simple/contracts'
import { useLocale } from '../../app/locale'
import { Card } from './card'

/** Thao tác nào đang chậm trên chính máy chủ này. */
export function SpeedCard({ speed }: { speed: SpeedItem[] }) {
  const { t } = useLocale()
  if (speed.length === 0) return null
  const cell = 'py-3 pl-3 text-right tabular-nums'
  return (
    <Card title={t('system.speed')}>
      <table className="w-full">
        <thead className="text-sm text-muted">
          <tr>
            <th className="text-left font-normal">{t('system.speed.operation')}</th>
            <th className={`${cell} font-normal`}>{t('system.speed.usual')}</th>
            <th className={`${cell} font-normal`}>{t('system.speed.slow')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {speed.map(({ operation, usualMs, slowMs }) => (
            <tr key={operation}>
              <td className="py-3 break-all">{operation}</td>
              <td className={cell}>{formatNumber(usualMs)} ms</td>
              <td className={cell}>{formatNumber(slowMs)} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
