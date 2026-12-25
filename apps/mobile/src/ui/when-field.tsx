import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { View } from 'react-native'
import { useLocale } from '../state/locale'
import { useLook } from '../state/theme'
import { Button } from './button'
import { Txt } from './text'

/** Chọn ngày giờ bằng bảng chọn của chính điện thoại. */
export function WhenField(props: {
  label: string
  hint: string
  value: Date
  onChange: (value: Date) => void
}) {
  const { locale } = useLocale()
  const { accent } = useLook()
  const { label, hint, value, onChange } = props
  const ask = (mode: 'date' | 'time') => () =>
    DateTimePickerAndroid.open({
      mode,
      value,
      is24Hour: true,
      ...(mode === 'date' && { minimumDate: new Date() }),
      onChange: ({ type }, next) => type === 'set' && next && onChange(next),
    })
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} weight={600}>
        {label}
      </Txt>
      {process.env.EXPO_OS === 'android' ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small variant="secondary" onPress={ask('date')}>
            {value.toLocaleDateString(locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'numeric',
            })}
          </Button>
          <Button small variant="secondary" icon="clock" onPress={ask('time')}>
            {value.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
          </Button>
        </View>
      ) : (
        <DateTimePicker
          mode="datetime"
          value={value}
          minimumDate={new Date()}
          accentColor={accent}
          locale={locale}
          onChange={(_, next) => next && onChange(next)}
        />
      )}
      <Txt size={13} tone="muted">
        {hint}
      </Txt>
    </View>
  )
}
