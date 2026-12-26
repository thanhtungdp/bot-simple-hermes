import { CHOICE_TONES } from '@simple/brand'
import type { Choice, Look } from '@simple/contracts'
import { View } from 'react-native'
import { useChat } from '../../state/chat'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { useNameOf } from './use-data'

const useStyles = makeStyles(() => ({
  chip: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 2, maxWidth: '100%' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  name: { flexShrink: 1 },
  look: { alignItems: 'center', justifyContent: 'center' },
}))

const useTone = (color: Choice['color']) => {
  const { dark } = useLook()
  const [ink, background] = CHOICE_TONES[color][dark ? 'dark' : 'light']
  return { ink, background }
}

export function ChoiceChip({ choice }: { choice: Choice }) {
  const styles = useStyles()
  const { ink, background } = useTone(choice.color)
  return (
    <View style={[styles.chip, { backgroundColor: background }]}>
      <Txt size={14} weight={600} numberOfLines={1} style={{ color: ink }}>
        {choice.name}
      </Txt>
    </View>
  )
}

/** Người hoặc bot, kèm ảnh nhỏ. */
export function PersonChip({ id, size = 15 }: { id: string; size?: number }) {
  const styles = useStyles()
  const bot = useChat((state) => state.agents.find((agent) => agent.id === id))
  const name = useNameOf()(id) ?? '…'
  return (
    <View style={styles.person}>
      {bot ? (
        <BotFace color={bot.color} shape={bot.shape} avatar={bot.avatar} size={22} />
      ) : (
        <PersonFace id={id} name={name} size={22} />
      )}
      <Txt size={size} numberOfLines={1} style={styles.name}>
        {name}
      </Txt>
    </View>
  )
}

/** Ô vuông màu có icon của bộ dữ liệu hoặc bảng. */
export function LookIcon({ look, size = 36 }: { look: Look; size?: number }) {
  const styles = useStyles()
  const { ink, background } = useTone(look.color)
  const box = { width: size, height: size, borderRadius: size * 0.3, backgroundColor: background }
  return (
    <View style={[styles.look, box]}>
      <Icon name={look.icon} size={size * 0.55} color={ink} />
    </View>
  )
}
