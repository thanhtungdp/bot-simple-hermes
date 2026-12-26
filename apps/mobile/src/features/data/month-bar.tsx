import type { Condition } from '@simple/contracts'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Txt } from '../../ui/text'

const useStyles = makeStyles(() => ({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  name: { flex: 1, textAlign: 'center' },
}))

const pad = (value: number) => String(value).padStart(2, '0')
const parts = (month: string) => month.split('-').map(Number) as [number, number]

/** `2026-12` cộng thêm vài tháng. */
export function shiftMonth(month: string, by: number) {
  const [year, at] = parts(month)
  const total = year * 12 + at - 1 + by
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}

export function inMonth(field: string, month: string): Condition[] {
  const [year, at] = parts(month)
  const last = new Date(year, at, 0).getDate()
  return [
    { field, op: 'gte', value: `${month}-01` },
    { field, op: 'lte', value: `${month}-${pad(last)}` },
  ]
}

/** Lịch trên điện thoại: xem từng tháng, các dòng xếp theo ngày. */
export function MonthBar(props: { month: string; onMonth: (month: string) => void }) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { month, onMonth } = props
  const [year, at] = parts(month)
  const name = new Date(year, at - 1, 1).toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
  })
  return (
    <View style={styles.bar}>
      <IconButton
        icon="back"
        label={t('data.prevMonth')}
        onPress={() => onMonth(shiftMonth(month, -1))}
      />
      <Txt weight={700} style={styles.name}>
        {name}
      </Txt>
      <IconButton
        icon="next"
        label={t('data.nextMonth')}
        onPress={() => onMonth(shiftMonth(month, 1))}
      />
    </View>
  )
}
