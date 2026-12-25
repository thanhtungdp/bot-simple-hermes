import { useEffect, useSyncExternalStore } from 'react'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { makeStyles } from '../state/theme'
import { Txt } from './text'

const SHOW_MS = 3_200
let current: { id: number; text: string } | null = null
let notify = () => {}

/** Lời báo ngắn hiện ở dưới rồi tự mất. */
export function toast(text: string) {
  current = { id: (current?.id ?? 0) + 1, text }
  notify()
}

const subscribe = (next: () => void) => {
  notify = next
  return () => {
    notify = () => {}
  }
}

const useStyles = makeStyles((look) => ({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 480,
    marginHorizontal: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: look.ink,
    pointerEvents: 'none',
  },
  text: { color: look.surface },
}))

export function Toaster() {
  const shown = useSyncExternalStore(subscribe, () => current)
  const { bottom } = useSafeAreaInsets()
  const styles = useStyles()
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => {
      current = null
      notify()
    }, SHOW_MS)
    return () => clearTimeout(timer)
  }, [shown])
  if (!shown) return null
  return (
    <Animated.View
      key={shown.id}
      entering={FadeInDown.duration(160)}
      exiting={FadeOutDown.duration(160)}
      accessibilityLiveRegion="polite"
      style={[styles.toast, { bottom: bottom + 88 }]}
    >
      <Txt size={15} style={styles.text}>
        {shown.text}
      </Txt>
    </Animated.View>
  )
}
