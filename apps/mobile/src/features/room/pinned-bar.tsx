import { boardHighlight, pinsOf, textOfPin } from '@simple/chat-core'
import { router } from 'expo-router'
import { type LayoutChangeEvent, View } from 'react-native'
import { useGo } from '../../lib/go'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Capsule, FLOAT_GAP } from '../../ui/float'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles(() => ({
  bar: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 8,
  },
  more: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
  },
  capsule: { minHeight: 40, borderRadius: 20, marginHorizontal: 10, marginBottom: FLOAT_GAP },
  words: { flex: 1 },
}))

/** Tin ghim trên cùng ngay dưới đầu khung chat: bấm chữ thì nhảy tới tin, bấm số thì xem hết. */
export function PinnedBar({
  conversationId,
  onLayout,
  onExpand,
}: {
  conversationId: string
  onLayout: (event: LayoutChangeEvent) => void
  onExpand: () => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const go = useGo()
  const { accent, muted } = useLook()
  const styles = useStyles()
  const item = useChat((state) => boardHighlight(state.board[conversationId] ?? [], me.id))
  const pins = useChat((state) => pinsOf(state.board[conversationId]).length)
  if (!item) return null
  const { kind, text, message } = item
  const press = () =>
    message
      ? go.message({ ...message, conversationId }, message.seq)
      : router.push({ pathname: '/info/[id]', params: { id: conversationId } })
  return (
    <View onLayout={onLayout}>
      <Capsule style={styles.capsule}>
        <Press onPress={press} style={styles.bar}>
          <Icon name={kind === 'poll' ? 'poll' : 'pin'} size={16} color={accent} />
          <Txt size={14} numberOfLines={1} style={styles.words}>
            <Txt size={14} weight={600}>{`${message?.senderName ?? t('board.poll')}: `}</Txt>
            {kind === 'pin' ? textOfPin(item, t) : text}
          </Txt>
        </Press>
        {pins > 0 && (
          <Press
            accessibilityLabel={t('board.pinsOpen', { count: pins })}
            onPress={onExpand}
            style={styles.more}
          >
            {pins > 1 && (
              <Txt size={13} weight={600} tone="muted">
                {pins}
              </Txt>
            )}
            <Icon name="chevronDown" size={16} color={muted} />
          </Press>
        )}
      </Capsule>
    </View>
  )
}
