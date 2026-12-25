import { hasReacted } from '@simple/chat-core'
import type { Emoji, Message } from '@simple/contracts'
import * as Haptics from 'expo-haptics'
import { Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { useAct } from '../../lib/act'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { font } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: -6, paddingHorizontal: 8 },
  chip: {
    height: 28,
    minWidth: 36,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: look.line,
    backgroundColor: look.surface,
  },
  mine: { borderColor: look.accent },
  text: { ...font(look, 14, 600, 1.3), color: look.muted },
  mineText: { color: look.accent },
}))

export function useToggleReaction() {
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  return (message: Message, emoji: Emoji) => {
    void Haptics.selectionAsync()
    void act(() => engine.reactions.toggle(message, emoji, { id: me.id, name: me.name }))
  }
}

/** Các cảm xúc đã có, nằm ngay dưới tin. Bấm vào để thả cùng hoặc gỡ. */
export function ReactionChips({ message }: { message: Message }) {
  const { t } = useLocale()
  const { id } = useMe()
  const toggle = useToggleReaction()
  const styles = useStyles()
  const { reactions = [] } = message
  if (reactions.length === 0) return null
  return (
    <View style={styles.row}>
      {reactions.map(({ emoji, users }) => {
        const mine = hasReacted(reactions, emoji, id)
        const names = users.map((user) => (user.id === id ? t('chat.you') : user.name)).join(', ')
        return (
          <Animated.View key={emoji} entering={ZoomIn.duration(160)}>
            <Press
              hitSlop={8}
              accessibilityLabel={`${t(`reaction.${emoji}`)}: ${names}`}
              accessibilityState={{ selected: mine }}
              onPress={() => toggle(message, emoji)}
              style={[styles.chip, mine && styles.mine]}
            >
              <Text allowFontScaling={false} style={[styles.text, mine && styles.mineText]}>
                {emoji}
                {users.length > 1 && ` ${users.length}`}
              </Text>
            </Press>
          </Animated.View>
        )
      })}
    </View>
  )
}
