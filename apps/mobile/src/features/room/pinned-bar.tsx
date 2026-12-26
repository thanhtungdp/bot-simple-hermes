import { boardHighlight } from '@simple/chat-core'
import { previewOf } from '@simple/i18n'
import { router } from 'expo-router'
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
    paddingHorizontal: 14,
  },
  capsule: { minHeight: 40, borderRadius: 20, marginHorizontal: 10, marginBottom: FLOAT_GAP },
  words: { flex: 1 },
}))

/** Tin ghim mới nhất ngay dưới đầu khung chat, bấm vào là nhảy tới tin đó. */
export function PinnedBar({ conversationId }: { conversationId: string }) {
  const { t } = useLocale()
  const me = useMe()
  const go = useGo()
  const { accent } = useLook()
  const styles = useStyles()
  const item = useChat((state) => boardHighlight(state.board[conversationId] ?? [], me.id))
  if (!item) return null
  const { kind, text, message } = item
  const press = () =>
    message
      ? go.message({ ...message, conversationId }, message.seq)
      : router.push({ pathname: '/info/[id]', params: { id: conversationId } })
  const words =
    kind !== 'pin' ? text : text ? previewOf({ text, files: [] }, t) : t('board.pinnedFile')
  return (
    <Capsule style={styles.capsule}>
      <Press onPress={press} style={styles.bar}>
        <Icon name={kind === 'poll' ? 'poll' : 'pin'} size={16} color={accent} />
        <Txt size={14} numberOfLines={1} style={styles.words}>
          <Txt size={14} weight={600}>{`${message?.senderName ?? t('board.poll')}: `}</Txt>
          {words}
        </Txt>
      </Press>
    </Capsule>
  )
}
