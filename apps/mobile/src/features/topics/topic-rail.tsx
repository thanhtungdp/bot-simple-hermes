import { topicKey } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useActivity } from '../../lib/use-activity'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { Dots } from '../../ui/dots'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { TopicForm } from './topic-form'
import { TopicMenu } from './topic-menu'

const useStyles = makeStyles((look) => ({
  rail: {
    width: 76,
    flexGrow: 0,
    backgroundColor: look.pane,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: look.line,
  },
  list: { padding: 6, gap: 4 },
  item: {
    minHeight: 64,
    borderRadius: 16,
    paddingHorizontal: 3,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  current: { backgroundColor: look.selected },
  name: { textAlign: 'center' },
  badge: {
    position: 'absolute',
    top: -5,
    left: 18,
    minWidth: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    backgroundColor: look.accent,
  },
  quiet: { backgroundColor: look.secondary },
  marks: { flexDirection: 'row', gap: 3 },
}))

function Item(props: {
  conversation: Conversation
  topic: Topic
  active: boolean
  onHold: () => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { topic, active, onHold } = props
  const { title, unread } = topic
  return (
    <Press
      accessibilityLabel={unread > 0 ? t('topic.unread', { name: title, count: unread }) : title}
      accessibilityState={{ selected: active }}
      onPress={() => router.setParams({ topic: topicKey(topic) ?? '', at: '', key: '' })}
      onLongPress={() => {
        void Haptics.selectionAsync()
        onHold()
      }}
      delayLongPress={280}
      style={[styles.item, active && styles.current]}
    >
      <OnSelected when={active}>
        <Inside {...props} />
      </OnSelected>
    </Press>
  )
}

function Inside({ conversation, topic, active }: Omit<Parameters<typeof Item>[0], 'onHold'>) {
  const { muted: faded } = useLook()
  const styles = useStyles()
  const { title, icon, unread, muted, pinned, closed } = topic
  const activity = useActivity({ conversationId: conversation.id, topicId: topicKey(topic) })
  return (
    <>
      <View>
        <Txt size={24} allowFontScaling={false}>
          {icon}
        </Txt>
        {unread > 0 && !active && (
          <View style={[styles.badge, muted && styles.quiet]}>
            <Txt size={11} weight={700} tone={muted ? 'muted' : 'onAccent'}>
              {unread > 99 ? '99+' : unread}
            </Txt>
          </View>
        )}
      </View>
      <Txt
        size={11}
        weight={600}
        numberOfLines={2}
        tone={active ? 'accent' : 'muted'}
        style={styles.name}
      >
        {title}
      </Txt>
      {activity && <Dots />}
      {(pinned || muted || closed) && (
        <View style={styles.marks}>
          {pinned && <Icon name="pin" size={11} color={faded} />}
          {muted && <Icon name="bellOff" size={11} color={faded} />}
          {closed && <Icon name="lock" size={11} color={faded} />}
        </View>
      )}
    </>
  )
}

/** Cột topic bên trái khung chat, như trên web. Giữ vào một topic để đổi tên, ghim, tắt báo. */
export function TopicRail({
  conversation,
  current,
}: {
  conversation: Conversation
  current: Topic
}) {
  const { t } = useLocale()
  const { muted } = useLook()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const canWrite = useMe().permissions.includes('chat.write')
  const [adding, setAdding] = useState(false)
  const [held, setHeld] = useState<string>()
  const { id, topics } = conversation
  const topic = topics.find((item) => item.id === held)
  return (
    <>
      <ScrollView
        accessibilityLabel={t('topic.list')}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.rail}
        contentContainerStyle={[styles.list, { paddingBottom: bottom + 6 }]}
      >
        {topics.map((item) => (
          <Item
            key={item.id}
            conversation={conversation}
            topic={item}
            active={item.id === current.id}
            onHold={() => setHeld(item.id)}
          />
        ))}
        {canWrite && (
          <Press onPress={() => setAdding(true)} style={styles.item}>
            <Icon name="plus" color={muted} />
            <Txt size={11} weight={600} tone="muted" style={styles.name}>
              {t('topic.new')}
            </Txt>
          </Press>
        )}
      </ScrollView>
      {adding && (
        <TopicForm
          conversationId={id}
          onClose={() => setAdding(false)}
          onCreated={(made) => router.setParams({ topic: made.id, at: '', key: '' })}
        />
      )}
      {topic && (
        <TopicMenu conversation={conversation} topic={topic} onClose={() => setHeld(undefined)} />
      )}
    </>
  )
}
