import { Text, type TextProps, type TextStyle } from 'react-native'
import { type Look, useLook } from '../state/theme'
import type { Weight } from '../state/typeface'

export const font = (look: Look, size: number, weight: Weight = 400, line = 1.4): TextStyle => ({
  ...look.face[weight],
  fontSize: size,
  lineHeight: Math.round(size * line),
  includeFontPadding: false,
})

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
      style={[font(look, size, weight), { color: look[tone] }, style]}
    />
  )
}
