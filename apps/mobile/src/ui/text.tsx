import { Platform, Text, type TextProps, type TextStyle } from 'react-native'
import { useLook } from '../state/theme'

/** iOS chọn phông theo tên file, Android theo độ đậm trong cùng một họ. */
const FAMILY = {
  400: Platform.select({ ios: 'BeVietnamPro-Regular', default: 'Be Vietnam Pro' }),
  600: Platform.select({ ios: 'BeVietnamPro-SemiBold', default: 'Be Vietnam Pro' }),
  700: Platform.select({ ios: 'BeVietnamPro-Bold', default: 'Be Vietnam Pro' }),
} as const
export type Weight = keyof typeof FAMILY

export const font = (size: number, weight: Weight = 400, line = 1.4): TextStyle => ({
  fontFamily: FAMILY[weight],
  fontWeight: weight,
  fontSize: size,
  lineHeight: Math.round(size * line),
  includeFontPadding: false,
})
export const familyOf = (weight: Weight) => FAMILY[weight]

/** Chữ lớn theo cài đặt của máy, nhưng có mức trần để hàng và nút không vỡ. */
export const MAX_SCALE = 1.4

export function Txt({
  size = 16,
  weight = 400,
  tone = 'ink',
  style,
  ...rest
}: TextProps & {
  size?: number
  weight?: Weight
  tone?: 'ink' | 'muted' | 'accent' | 'danger' | 'onAccent'
}) {
  const look = useLook()
  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE}
      {...rest}
      style={[font(size, weight), { color: look[tone] }, style]}
    />
  )
}
