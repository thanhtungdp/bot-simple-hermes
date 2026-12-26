import { type IconName, iconShape, iconStroke } from '@simple/brand'
import { memo } from 'react'
import Svg, { Path } from 'react-native-svg'

export type { IconName }

export const Icon = memo(function Icon({
  name,
  size = 22,
  color,
  solid,
}: {
  name: IconName
  size?: number
  color: string
  /** Tô kín, dùng cho mục đang mở. */
  solid?: boolean
}) {
  const { line, fill } = iconShape(name, solid)
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {line && (
        <Path
          d={line}
          stroke={color}
          strokeWidth={iconStroke(size)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {fill && <Path d={fill} fill={color} fillRule="evenodd" />}
    </Svg>
  )
})
