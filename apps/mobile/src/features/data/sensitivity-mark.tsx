import { labelLook } from '@simple/chat-core'
import type { Sensitivity } from '@simple/contracts'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { toast } from '../../ui/toast'

/** Dấu nhỏ cạnh tên bảng hoặc cột có nhãn nhạy cảm. `explains` thì bấm vào là hiện ý nghĩa của nhãn. */
export function SensitivityMark(props: {
  item: { sensitivity?: Sensitivity }
  explains?: boolean
}) {
  const { t } = useLocale()
  const { muted } = useLook()
  const look = labelLook(props.item)
  if (!look) return null
  const icon = <Icon name={look.icon} size={15} color={muted} />
  if (props.explains) {
    return (
      <Press accessibilityLabel={t(look.hint)} hitSlop={14} onPress={() => toast(t(look.hint))}>
        {icon}
      </Press>
    )
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t(look.hint)}>
      {icon}
    </View>
  )
}
