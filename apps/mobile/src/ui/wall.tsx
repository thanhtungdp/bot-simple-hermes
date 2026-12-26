import type { NativeTheme } from '@simple/brand'
import type { ReactNode } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { useLook } from '../state/theme'

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { position: 'absolute', width: '100%', height: '100%', pointerEvents: 'none' },
})

/** Vẽ sẵn bằng `pnpm --filter @simple/brand patterns`. Vẽ SVG lúc mở phòng làm khựng cả màn hình. */
const TILES = {
  doodle: require('../../assets/patterns/doodle.png'),
  hearts: require('../../assets/patterns/hearts.png'),
  leaves: require('../../assets/patterns/leaves.png'),
  dots: require('../../assets/patterns/dots.png'),
  waves: require('../../assets/patterns/waves.png'),
  grid: require('../../assets/patterns/grid.png'),
}

export function Pattern({ pattern, color }: NonNullable<NativeTheme['sheet']>) {
  return (
    <Image
      source={TILES[pattern]}
      resizeMode="repeat"
      tintColor={color}
      fadeDuration={0}
      style={styles.sheet}
    />
  )
}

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
      {sheet && <Pattern {...sheet} />}
      {children}
    </View>
  )
}
