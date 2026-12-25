import { ICONS, type IconName } from '@simple/brand'
import { memo } from 'react'
import Svg, { Path } from 'react-native-svg'

export type { IconName }

export const Icon = memo(function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName
  size?: number
  color: string
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={ICONS[name]}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
})
