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
  tab: { borderRadius: 15 },
  fit: { flexGrow: 1, flexShrink: 1 },
  inner: { minHeight: 38, borderRadius: 15, paddingHorizontal: 10, justifyContent: 'center' },
  tight: { paddingHorizontal: 6 },
  on: { backgroundColor: look.selected },
  word: { textAlign: 'center' },
}))

/** Vài mục nằm cạnh nhau, chọn một. */
export function Segments<T extends string>(props: {
  value: T
  items: { value: T; label: string }[]
  flush?: boolean
  onChange: (value: T) => void
}) {
  const styles = useStyles()
  return (
    <View accessibilityRole="tablist" style={[styles.tabs, props.flush && styles.flush]}>
      {props.items.map(({ value, label }) => {
        const selected = value === props.value
        return (
          <View key={value} style={styles.fit}>
            <Press
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => props.onChange(value)}
              style={styles.tab}
            >
              <View style={[styles.inner, props.flush && styles.tight, selected && styles.on]}>
                <OnSelected when={selected}>
                  <Txt
                    size={14}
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
