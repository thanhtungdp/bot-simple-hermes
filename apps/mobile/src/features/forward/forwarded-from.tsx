import type { Message } from '@simple/contracts'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { BotText } from '../chat/message-text'

const useStyles = makeStyles((look) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2, opacity: 0.75 },
  name: { flexShrink: 1 },
  paper: {
    marginTop: 3,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: look.bubbleThem,
  },
}))

/** Dòng đầu của tin được chuyển tiếp, cho biết ai viết ra nó. */
export function ForwardedFrom(props: {
  from: Message['forwardedFrom'] | undefined
  color: string
}) {
  const { from, color } = props
  const { t } = useLocale()
  const styles = useStyles()
  if (!from) return null
  return (
    <View style={styles.row}>
      <Icon name="forward" size={14} color={color} />
      <Txt size={13} numberOfLines={1} style={[styles.name, { color }]}>
        {t('message.forwardedFrom', { name: from.name })}
      </Txt>
    </View>
  )
}

/** Chữ của bot nằm trong bong bóng của mình: thêm nền riêng, vì bảng và đoạn mã có màu theo nền sáng. */
export function ForwardedBotText({ text }: { text: string }) {
  const styles = useStyles()
  return (
    <View style={styles.paper}>
      <BotText text={text} />
    </View>
  )
}
