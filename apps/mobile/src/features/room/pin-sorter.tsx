import { moved } from '@simple/chat-core'
import type { BoardItem } from '@simple/contracts'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler'
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { PIN_ROW, PinRow } from './pin-row'

const SLIDE = { duration: 160 }

const useStyles = makeStyles((look) => ({
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: PIN_ROW,
    backgroundColor: look.surface,
  },
  grip: { width: 44, height: PIN_ROW, alignItems: 'center', justifyContent: 'center' },
}))

interface Sorting {
  /** Thứ tự đang hiện. Các dòng tự trượt theo, React không phải vẽ lại khi đang kéo. */
  order: SharedValue<string[]>
  /** Dòng đang nằm dưới ngón tay, và chỗ của nó. */
  held: SharedValue<string>
  y: SharedValue<number>
}

function Line(props: {
  item: BoardItem
  sorting: Sorting
  onDrop: (ids: string[]) => void
  onStep: (id: string, by: number) => void
  onRemove: (id: string) => void
}) {
  const { item, onDrop, onStep, onRemove } = props
  const { order, held, y } = props.sorting
  const { id } = item
  const { t } = useLocale()
  const { muted, shadow } = useLook()
  const styles = useStyles()
  const from = useSharedValue(0)
  const drag = Gesture.Pan()
    .minDistance(1)
    .maxPointers(1)
    .onStart(() => {
      if (held.value) return
      from.value = order.value.indexOf(id)
      y.value = from.value * PIN_ROW
      held.value = id
    })
    .onUpdate(({ translationY }) => {
      if (held.value !== id) return
      const last = order.value.length - 1
      const next = Math.min(Math.max(from.value * PIN_ROW + translationY, 0), last * PIN_ROW)
      y.value = next
      const to = Math.round(next / PIN_ROW)
      if (to === order.value.indexOf(id)) return
      const rest = order.value.filter((other) => other !== id)
      order.value = [...rest.slice(0, to), id, ...rest.slice(to)]
    })
    .onFinalize(() => {
      if (held.value !== id) return
      const at = order.value.indexOf(id)
      y.value = withTiming(at * PIN_ROW, SLIDE, () => {
        held.value = ''
      })
      if (at !== from.value) scheduleOnRN(onDrop, order.value)
    })
  const place = useAnimatedStyle(() => {
    const mine = held.value === id
    const rest = order.value.indexOf(id) * PIN_ROW
    return {
      zIndex: mine ? 1 : 0,
      boxShadow: mine ? shadow : 'none',
      transform: [{ translateY: mine ? y.value : withTiming(rest, SLIDE) }],
    }
  })
  return (
    <Animated.View style={[styles.line, place]}>
      <PinRow
        item={item}
        before={<IconButton icon="close" label={t('board.unpin')} onPress={() => onRemove(id)} />}
        after={
          <GestureDetector gesture={drag}>
            <View
              style={styles.grip}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={t('board.drag')}
              accessibilityActions={[
                { name: 'increment', label: t('board.moveUp') },
                { name: 'decrement', label: t('board.moveDown') },
              ]}
              onAccessibilityAction={({ nativeEvent }) =>
                onStep(id, nativeEvent.actionName === 'increment' ? -1 : 1)
              }
            >
              <Icon name="grip" size={20} color={muted} />
            </View>
          </GestureDetector>
        }
      />
    </Animated.View>
  )
}

/** Danh sách ghim lúc chỉnh sửa: bỏ ghim, hoặc nắm tay cầm bên phải để kéo tới chỗ mới. */
export function PinSorter(props: {
  pins: BoardItem[]
  onSort: (ids: string[]) => void
  onRemove: (id: string) => void
}) {
  const { pins, onSort, onRemove } = props
  const ids = pins.map(({ id }) => id)
  const key = ids.join()
  const order = useSharedValue(ids)
  const held = useSharedValue('')
  const y = useSharedValue(0)
  // Người khác ghim thêm hay bỏ bớt trong lúc đang mở.
  useEffect(() => {
    order.value = key ? key.split(',') : []
  }, [key, order])
  const step = (id: string, by: number) => {
    const at = ids.indexOf(id)
    const to = at + by
    if (to >= 0 && to < ids.length) onSort(moved(ids, at, to))
  }
  return (
    <ScrollView>
      <View style={{ height: pins.length * PIN_ROW }}>
        {pins.map((item) => (
          <Line
            key={item.id}
            item={item}
            sorting={{ order, held, y }}
            onDrop={onSort}
            onStep={step}
            onRemove={onRemove}
          />
        ))}
      </View>
    </ScrollView>
  )
}
