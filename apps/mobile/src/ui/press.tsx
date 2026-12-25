import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import { useLook } from '../state/theme'

/** Mọi thứ bấm được. Android có gợn sóng như app gốc, iOS thì mờ đi. */
export function Press({
  style,
  children,
  round,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  /** Gợn sóng lan ra ngoài mép, dành cho nút tròn chỉ có hình. */
  round?: boolean
}) {
  const { hover } = useLook()
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: hover, borderless: round ?? false, foreground: !round }}
      {...rest}
      style={({ pressed }) => [
        { overflow: round ? 'visible' : 'hidden' },
        style,
        rest.disabled && rest.onPress && { opacity: 0.5 },
        process.env.EXPO_OS !== 'android' && pressed && { opacity: 0.6 },
      ]}
    >
      {children}
    </Pressable>
  )
}
