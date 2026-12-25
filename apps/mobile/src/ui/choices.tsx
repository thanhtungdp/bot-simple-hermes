import type { ReactNode } from 'react'
import { View } from 'react-native'
import { makeStyles, OnSelected } from '../state/theme'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: {
    flexGrow: 1,
    // Thẻ lẻ ở hàng cuối không giãn ra hết hàng.
    maxWidth: '49%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: look.line,
  },
  on: { borderColor: look.accent, backgroundColor: look.selected },
}))

/** Chọn một trong vài thẻ, có hình xem trước. */
export function Choices<T extends string | number>(props: {
  label: string
  value: T
  /** Bề rộng nhỏ nhất của mỗi thẻ, để màn hình rộng tự xếp thêm cột. */
  basis: number
  options: { value: T; label: string; preview?: ReactNode }[]
  onChange: (value: T) => void
}) {
  const styles = useStyles()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={props.label} style={styles.grid}>
      {props.options.map(({ value, label, preview }) => (
        <Press
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === props.value }}
          onPress={() => props.onChange(value)}
          style={[styles.item, { flexBasis: props.basis }, value === props.value && styles.on]}
        >
          {preview}
          <OnSelected when={value === props.value}>
            <Txt size={14} weight={600} numberOfLines={1}>
              {label}
            </Txt>
          </OnSelected>
        </Press>
      ))}
    </View>
  )
}
