import { BRAND_NAME, LOGO } from '@simple/brand'
import Svg, { Path } from 'react-native-svg'
import { useLook } from '../state/theme'

export function Logo({ size = 64 }: { size?: number }) {
  const { accent, onAccent } = useLook()
  return (
    <Svg width={size} height={size} viewBox={LOGO.viewBox} accessibilityLabel={BRAND_NAME}>
      <Path d={LOGO.bubble} fill={accent} />
      <Path d={LOGO.face} stroke={onAccent} strokeWidth={3.5} strokeLinecap="round" fill="none" />
    </Svg>
  )
}
