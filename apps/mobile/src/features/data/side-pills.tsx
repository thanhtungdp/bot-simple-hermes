import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react'
import { ScrollView, View } from 'react-native'
import { makeStyles, OnSelected } from '../../state/theme'
import { Press } from '../../ui/press'
import { SideScroll } from '../swipe-back/swipe-back'

const useStyles = makeStyles((look) => ({
  line: { paddingHorizontal: 12, gap: 6, paddingVertical: 4 },
  pill: { borderRadius: 14 },
  inner: {
    minHeight: 40,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  on: { backgroundColor: look.selected },
}))

export interface Pill {
  id: string
  label: string
  view: (selected: boolean) => ReactNode
}

/** Một hàng nút cuộn ngang, chọn một. Nút đang chọn luôn được đưa vào tầm mắt. */
export function SidePills(props: {
  label: string
  items: readonly Pill[]
  selected: string
  onSelect: (id: string) => void
}) {
  const styles = useStyles()
  const { items, selected, onSelect } = props
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const places = useRef<Record<string, number>>({})
  const show = (id: string) =>
    scroll.current?.scrollTo({ x: Math.max(0, (places.current[id] ?? 0) - 40), animated: true })
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ cuộn khi đổi mục
  useEffect(() => show(selected), [selected])
  return (
    <SideScroll>
      <ScrollView
        ref={scroll}
        horizontal
        accessibilityRole="tablist"
        accessibilityLabel={props.label}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.line}
      >
        {items.map(({ id, label, view }) => (
          <View
            key={id}
            onLayout={({ nativeEvent }) => {
              places.current[id] = nativeEvent.layout.x
              if (id === selected) show(id)
            }}
          >
            <Press
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: id === selected }}
              onPress={() => onSelect(id)}
              style={styles.pill}
            >
              <View style={[styles.inner, id === selected && styles.on]}>
                <OnSelected when={id === selected}>{view(id === selected)}</OnSelected>
              </View>
            </Press>
          </View>
        ))}
      </ScrollView>
    </SideScroll>
  )
}
