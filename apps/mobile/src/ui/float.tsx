import { fadeDown } from '@simple/brand'
import type { ReactNode } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { makeStyles } from '../state/theme'

export const FLOAT = 48
export const FLOAT_GAP = 8

const useStyles = makeStyles((look) => ({
  capsule: {
    minWidth: FLOAT,
    minHeight: FLOAT,
    borderRadius: FLOAT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.dock,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: look.line,
    boxShadow: look.shadow,
  },
  fade: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: FLOAT_GAP,
    paddingHorizontal: 10,
    paddingBottom: FLOAT_GAP,
    pointerEvents: 'box-none',
  },
}))

/** Viên nang nổi trên nội dung: nút quay lại, tên phòng, nhóm nút, tin ghim. */
export function Capsule({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  return <View style={[useStyles().capsule, style]}>{children}</View>
}

/** Hàng viên nang trên cùng, đã chừa mép trên của máy. */
export function FloatRow({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets()
  return <View style={[useStyles().row, { paddingTop: top + 6 }]}>{children}</View>
}

/** Nội dung tan dần khi trôi lên dưới hàng nổi. `color` là màu nền của trang. */
export function TopFade({ color, height }: { color: string; height: number }) {
  return <View style={[useStyles().fade, { height, backgroundImage: fadeDown(color) }]} />
}

/** Chỗ mà hàng viên nang chiếm, để nội dung bên dưới bắt đầu ngay sau nó. */
export const useFloatHeight = () => useSafeAreaInsets().top + 6 + FLOAT + FLOAT_GAP
