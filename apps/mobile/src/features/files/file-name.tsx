import type { ComponentProps } from 'react'
import { View } from 'react-native'
import { Txt } from '../../ui/text'

/** Đủ thấy phiên bản và loại file. */
const TAIL = 9

/**
 * Tên file một dòng, dài quá thì cắt ở giữa vì cuối tên có phiên bản và loại file. Chia làm hai phần chứ không dùng
 * `ellipsizeMode="middle"`: Android cắt như vậy hay mất nửa chữ cái cuối.
 */
export function FileName({
  name,
  size,
}: {
  name: string
  size?: ComponentProps<typeof Txt>['size']
}) {
  // Máy bỏ qua dấu cách ở mép khi đo chữ, nên chỗ nối sẽ dính liền nếu dùng dấu cách thường.
  const text = name.replaceAll(' ', '\u00a0')
  const cut = Math.max(0, text.length - TAIL)
  const look = { size: size ?? 16, weight: 600, numberOfLines: 1 } as const
  return (
    <View accessible accessibilityLabel={name} style={{ flexDirection: 'row' }}>
      {cut > 0 && (
        <Txt {...look} style={{ flexShrink: 1 }}>
          {text.slice(0, cut)}
        </Txt>
      )}
      <Txt {...look}>{text.slice(cut)}</Txt>
    </View>
  )
}
