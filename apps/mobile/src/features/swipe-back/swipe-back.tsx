import type { ReactNode } from 'react'
import { type StyleProp, View, type ViewStyle } from 'react-native'

/** iPhone có sẵn cử chỉ quay lại của hệ thống, web dùng nút của trình duyệt. */
export const SwipeStack = ({
  children,
}: {
  children: (parts: { still: boolean; nativeProps: object }) => ReactNode
}) => children({ still: false, nativeProps: {} })

export const SwipePage = ({
  children,
}: {
  id: string
  root: boolean
  able: boolean
  children: ReactNode
}) => <>{children}</>

/** Vùng cuộn ngang bên trong trang. */
export const SideScroll = ({
  style,
  children,
}: {
  on?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) => <View style={style}>{children}</View>
