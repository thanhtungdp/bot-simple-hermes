import { FILE_COLORS, FILE_FOLD, FILE_GLYPHS, FILE_PAGE, fileLabel } from '@simple/brand'
import { lookOf } from '@simple/chat-core'
import { memo } from 'react'
import Svg, { Path, Text } from 'react-native-svg'
import { useLook } from '../state/theme'
import { familyOf } from './text'

/** Hình trang giấy gập góc, màu theo loại file, giống trên web. */
export const FileIcon = memo(function FileIcon({
  name,
  mime,
  size = 40,
}: {
  name: string
  mime: string
  size?: number
}) {
  const { surface } = useLook()
  const { group, extension } = lookOf({ name, mime })
  const glyph = FILE_GLYPHS[group]
  const label = fileLabel(group, extension)
  const letter = label.length === 1
  return (
    <Svg width={(size * 36) / 42} height={size} viewBox="0 0 36 42">
      <Path d={FILE_PAGE} fill={FILE_COLORS[group]} />
      <Path d={FILE_FOLD} fill={surface} fillOpacity={0.4} />
      {glyph ? (
        <Path
          d={glyph}
          fill={surface}
          stroke={surface}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <Text
          x={18}
          y={letter ? 33 : 31}
          textAnchor="middle"
          fill={surface}
          fontFamily={familyOf(700)}
          fontWeight="700"
          fontSize={letter ? 18 : label.length > 3 ? 10 : 12}
        >
          {label}
        </Text>
      )}
    </Svg>
  )
})
