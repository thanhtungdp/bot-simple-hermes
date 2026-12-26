import { labelLook } from '@simple/chat-core'
import type { Sensitivity } from '@simple/contracts'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'

/** Dấu nhỏ cạnh tên bảng hoặc cột có nhãn nhạy cảm. */
export function SensitivityMark({ item }: { item: { sensitivity?: Sensitivity } }) {
  const { t } = useLocale()
  const { muted } = useLook()
  const look = labelLook(item)
  if (!look) return null
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t(look.hint)}>
      <Icon name={look.icon} size={15} color={muted} />
    </View>
  )
}
