import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { useLook } from '../state/theme'

const styles = StyleSheet.create({ fill: { flex: 1 } })

/** Nền chuyển màu của theme Liquid. Theme phẳng thì chỉ là một màu. */
export function Backdrop({ children }: { children: ReactNode }) {
  const { liquid, backdrop, surface } = useLook()
  const paint = liquid && backdrop ? { backgroundImage: backdrop } : undefined
  return <View style={[styles.fill, { backgroundColor: surface }, paint]}>{children}</View>
}

/** Hình nền sau tin nhắn. Nằm yên, không cuộn theo, nên chỉ vẽ một lần. */
export function ChatWall({ children }: { children: ReactNode }) {
  const { liquid, backdrop, wall, sheet } = useLook()
  return (
    <View
      style={[
        styles.fill,
        !(liquid && backdrop) && { backgroundColor: wall },
        backdrop !== undefined && { backgroundImage: backdrop },
      ]}
    >
      {sheet && (
        <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          <SvgXml xml={sheet} width="100%" height="100%" />
        </View>
      )}
      {children}
    </View>
  )
}
