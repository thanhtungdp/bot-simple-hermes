import { View } from 'react-native'
import { makeStyles, OnSelected } from '../state/theme'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginTop: 4,
    borderRadius: 18,
    padding: 3,
    backgroundColor: look.secondary,
  },
  /** Nằm trong viên nang nổi, viên nang đã có nền. */
  flush: { flex: 1, marginHorizontal: 0, marginTop: 0, backgroundColor: 'transparent' },
  /** Đứng cùng hàng với tên trang. */
  small: { marginHorizontal: 0, marginTop: 0 },
  tab: { borderRadius: 15 },
  fit: { flexGrow: 1, flexShrink: 1 },
  inner: { minHeight: 38, borderRadius: 15, paddingHorizontal: 10, justifyContent: 'center' },
  tight: { paddingHorizontal: 6 },
  short: { minHeight: 36, paddingHorizontal: 9 },
  on: { backgroundColor: look.selected },
  word: { textAlign: 'center' },
}))

/** Vài mục nằm cạnh nhau, chọn một. */
export function Segments<T extends string>(props: {
  value: T
  items: { value: T; label: string }[]
  flush?: boolean
  small?: boolean
  label?: string
  onChange: (value: T) => void
}) {
  const styles = useStyles()
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={props.label}
      style={[styles.tabs, props.flush && styles.flush, props.small && styles.small]}
    >
      {props.items.map(({ value, label }) => {
        const selected = value === props.value
        return (
          <View key={value} style={!props.small && styles.fit}>
            <Press
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => props.onChange(value)}
              style={styles.tab}
            >
              <View
                style={[
                  styles.inner,
                  props.flush && styles.tight,
                  props.small && styles.short,
                  selected && styles.on,
                ]}
              >
                <OnSelected when={selected}>
                  <Txt
                    size={props.small ? 13.5 : 14}
                    weight={600}
                    tone={selected ? 'accent' : 'muted'}
                    numberOfLines={1}
                    style={styles.word}
                  >
                    {label}
                  </Txt>
                </OnSelected>
              </View>
            </Press>
          </View>
        )
      })}
    </View>
  )
}
