import type { Field } from '@simple/contracts'
import { formatDate, formatMoney, formatNumber, kindOf } from '@simple/contracts/table-values'
import { useLocale } from '../../app/locale'
import { CheckMark } from './cell-view'
import { ChoiceChip } from './choice-chip'
import { PersonChip } from './person-chip'

/** Tên của một nhóm, hiện đúng kiểu của cột đang gom. */
export function GroupLabel({ field, value }: { field: Field; value: string | null }) {
  const { t, locale } = useLocale()
  const kind = kindOf(field)
  if (kind === 'check') return <CheckMark on={value === 'true'} />
  if (value === null) return <span className="truncate text-muted">{t('data.laneEmpty')}</span>
  if (kind === 'select') {
    const choice = field.choices.find(({ id }) => id === value)
    return choice ? <ChoiceChip choice={choice} /> : null
  }
  if (kind === 'person') return <PersonChip id={value} />
  const text =
    kind === 'date'
      ? formatDate(value)
      : kind === 'money'
        ? formatMoney(Number(value), field.currency, locale)
        : kind === 'number'
          ? formatNumber(Number(value), locale)
          : value
  return <span className="truncate">{text}</span>
}
