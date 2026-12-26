import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { localToday } from '@simple/chat-core'
import { type ReactNode, useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Sheet } from '../../ui/sheet'

const NATIVE = process.env.EXPO_OS === 'android'

/** Giữa trưa, để đổi múi giờ không làm lệch sang ngày khác. */
const toDate = (day: string | undefined) => new Date(`${day ?? localToday()}T12:00:00`)

/** Chọn một ngày bằng lịch của chính điện thoại. Trả về `null` là bỏ ngày đang có. */
export function DateBox(props: {
  label: string
  value: string | undefined
  onChange: (day: string | null) => void
  children: (open: () => void) => ReactNode
}) {
  const { t, locale } = useLocale()
  const { accent } = useLook()
  const { label, value, onChange } = props
  const [picked, setPicked] = useState<Date>()
  const open = () => {
    if (!NATIVE) return setPicked(toDate(value))
    DateTimePickerAndroid.open({
      mode: 'date',
      value: toDate(value),
      ...(value && { neutralButton: { label: t('data.clearDate') } }),
      onChange: ({ type }, next) => {
        if (type === 'neutralButtonPressed') onChange(null)
        if (type === 'set' && next) onChange(localToday(next))
      },
    })
  }
  return (
    <>
      {props.children(open)}
      {picked && (
        <Sheet title={label} onClose={() => setPicked(undefined)}>
          <View style={{ paddingHorizontal: 16, gap: 8 }}>
            <DateTimePicker
              mode="date"
              display="inline"
              value={picked}
              accentColor={accent}
              locale={locale}
              onChange={(_, next) => next && setPicked(next)}
            />
            <Button
              onPress={() => {
                onChange(localToday(picked))
                setPicked(undefined)
              }}
            >
              {t('data.done')}
            </Button>
            {value && (
              <Button
                variant="quiet"
                onPress={() => {
                  onChange(null)
                  setPicked(undefined)
                }}
              >
                {t('data.clearDate')}
              </Button>
            )}
          </View>
        </Sheet>
      )}
    </>
  )
}
