import { activeRun, chatPlace, chatRuns, chatUnread, runLabel } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { previewOf, shortTime } from '@simple/i18n'
import * as Haptics from 'expo-haptics'
import { memo } from 'react'
import { View } from 'react-native'
import { useGo } from '../../lib/go'
import { useActivity } from '../../lib/use-activity'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { Dots } from '../../ui/dots'
import { ConversationFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

export const ROW_HEIGHT = 74

const useStyles = makeStyles((look) => ({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  open: { backgroundColor: look.selected },
  body: { flex: 1, minWidth: 0, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grow: { flexShrink: 1, flexGrow: 1 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.accent,
  },
  quiet: { backgroundColor: look.secondary },
}))

export const ConversationRow = memo(function ConversationRow({
  id,
  open,
  onHold,
}: {
  id: string
  /** Đang mở ở cột bên phải. */
  open: boolean
  onHold: (id: string) => void
}) {
  const engine = useEngine()
  const go = useGo()
  const styles = useStyles()
  const item = useChat((state) => state.conversations.find((room) => room.id === id))
  if (!item) return null
  return (
    <Press
      // Chạm ngón tay xuống là đọc sẵn tin từ máy, nhấc lên thì khung chat đã có dữ liệu.
      onPressIn={() => void engine.openPlace(chatPlace(item, engine.trail.placeOf(id)))}
      onPress={() => go.room(id)}
      onLongPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
        onHold(id)
      }}
      style={[styles.row, open && styles.open]}
    >
      <OnSelected when={open}>
        <Inside item={item} />
      </OnSelected>
    </Press>
  )
})

function Inside({ item }: { item: Conversation }) {
  const { t, locale } = useLocale()
  const me = useMe()
  const look = useLook()
  const styles = useStyles()
  const { id } = item
  const run = useChat((state) => activeRun(chatRuns(item, state.runs[id])))
  const draft = useChat((state) => state.drafts[id])
  const activity = useActivity({ conversationId: id })
  const { lastMessage: last, muted, pinned, title } = item
  const channel = item.kind === 'channel'
  const mine = last?.sender.id === me.id
  const sender = mine ? `${t('chat.you')}: ` : channel && last ? `${last.sender.name}: ` : ''
  const subtitle = channel
    ? t('channel.size', { people: item.memberCount, bots: item.agents.length })
    : (item.agent?.role ?? t('person.direct'))
  const said = last && (last.erased ? t('message.erased') : sender + previewOf(last, t))
  const unread = chatUnread(item)
  const bold = unread > 0 && !muted
  return (
    <>
      <ConversationFace conversation={item} run={run} size={50} />
      <View style={styles.body}>
        <View style={styles.line}>
          <Txt weight={bold ? 700 : 600} numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          {pinned && <Icon name="pin" size={13} color={look.muted} />}
          {muted && <Icon name="bellOff" size={13} color={look.muted} />}
          <View style={{ flexGrow: 1 }} />
          {last && (
            <Txt
              size={12}
              weight={bold ? 600 : 400}
              tone={bold ? 'accent' : 'muted'}
              numberOfLines={1}
              style={{ flexShrink: 0 }}
            >
              {shortTime(last.createdAt, locale)}
            </Txt>
          )}
        </View>
        <View style={styles.line}>
          {activity ? (
            <>
              <Txt size={14} weight={600} tone="accent" numberOfLines={1} style={{ flexShrink: 1 }}>
                {activity}
              </Txt>
              <Dots />
              <View style={{ flex: 1 }} />
            </>
          ) : (
            <Txt size={14} tone={bold ? 'ink' : 'muted'} numberOfLines={1} style={styles.grow}>
              {run && !channel ? t(runLabel(run)) : draft || said || subtitle}
            </Txt>
          )}
          {unread > 0 && (
            <View style={[styles.badge, muted && styles.quiet]}>
              <Txt size={12} weight={700} tone={muted ? 'muted' : 'onAccent'}>
                {unread > 99 ? '99+' : unread}
              </Txt>
            </View>
          )}
        </View>
      </View>
    </>
  )
}
