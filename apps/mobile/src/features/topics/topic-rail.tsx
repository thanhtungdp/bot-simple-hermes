import { flipTopicSide, topicKey, topicSide } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { type LayoutRectangle, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useActivity } from '../../lib/use-activity'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Dots } from '../../ui/dots'
import { Capsule, FLOAT_GAP } from '../../ui/float'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { SideScroll } from '../swipe-back/swipe-back'
import { TopicForm } from './topic-form'
import { TopicMenu } from './topic-menu'

const useStyles = makeStyles((look) => ({
  rail: {
    flex: 1,
    width: 70,
    flexDirection: 'column',
    justifyContent: 'flex-start',
    marginLeft: 8,
    paddingTop: 4,
    borderRadius: 26,
    overflow: 'hidden',
  },
  bar: {
    marginHorizontal: 10,
    marginBottom: FLOAT_GAP,
    paddingLeft: 3,
    overflow: 'hidden',
  },
  scroll: { flex: 1, alignSelf: 'stretch' },
  list: { paddingHorizontal: 4, paddingTop: 2, gap: 4 },
  line: { paddingLeft: 2, paddingRight: 8, paddingVertical: 4, gap: 4 },
  flat: {
    height: 40,
    maxWidth: 210,
    borderRadius: 20,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  flatName: { flexShrink: 1 },
  near: { top: -7, left: 10 },
  item: {
    minHeight: 64,
    borderRadius: 20,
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
  /** Nằm ngang: hình và tên cùng một hàng. */
  top: boolean
  onHold: () => void
  onPlace: (box: LayoutRectangle) => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { topic, active, top, onHold, onPlace } = props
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
      onLayout={({ nativeEvent }) => onPlace(nativeEvent.layout)}
      style={[top ? styles.flat : styles.item, active && styles.current]}
    >
      <OnSelected when={active}>
        <Inside {...props} />
      </OnSelected>
    </Press>
  )
}

function Inside({ conversation, topic, active, top }: Parameters<typeof Item>[0]) {
  const { muted: faded } = useLook()
  const styles = useStyles()
  const { title, icon, unread, muted, pinned, closed } = topic
  const activity = useActivity({ conversationId: conversation.id, topicId: topicKey(topic) })
  return (
    <>
      <View>
        <Txt size={top ? 18 : 24} allowFontScaling={false}>
          {icon}
        </Txt>
        {unread > 0 && !active && (
          <View style={[styles.badge, top && styles.near, muted && styles.quiet]}>
            <Txt size={11} weight={700} tone={muted ? 'muted' : 'onAccent'}>
              {unread > 99 ? '99+' : unread}
            </Txt>
          </View>
        )}
      </View>
      <Txt
        size={top ? 14 : 11}
        weight={600}
        numberOfLines={top ? 1 : 2}
        tone={active ? 'accent' : 'muted'}
        style={top ? styles.flatName : styles.name}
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

/** Thanh topic, như trên web: cột bên trái hoặc hàng ngang dưới đầu khung chat. Giữ vào một topic để đổi tên, ghim, tắt báo. */
export function TopicRail({
  conversation,
  topics,
  current,
}: {
  conversation: Conversation
  topics: Topic[]
  current: Topic
}) {
  const { t } = useLocale()
  const { muted } = useLook()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const canWrite = useMe().permissions.includes('chat.write')
  const [adding, setAdding] = useState(false)
  const [held, setHeld] = useState<string>()
  const top = useStore(topicSide, (state) => state.top)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const boxes = useRef<Record<string, LayoutRectangle>>({})
  /** Topic đang mở luôn nằm trong tầm nhìn, chừa một chút để thấy topic đứng trước nó. */
  const show = (box: LayoutRectangle | undefined) =>
    box && scroll.current?.scrollTo(top ? { x: box.x - 60 } : { y: box.y - 60 })
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ cuộn khi đổi topic
  useEffect(() => void show(boxes.current[current.id]), [current.id])
  const { id } = conversation
  const topic = topics.find((item) => item.id === held)
  return (
    <>
      <Capsule style={top ? styles.bar : [styles.rail, { marginBottom: bottom + 8 }]}>
        <IconButton
          icon={top ? 'barLeft' : 'barTop'}
          label={t(top ? 'topic.toLeft' : 'topic.toTop')}
          onPress={flipTopicSide}
        />
        <SideScroll on={top} style={styles.scroll}>
          <ScrollView
            key={String(top)}
            ref={scroll}
            horizontal={top}
            accessibilityLabel={t('topic.list')}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
            contentContainerStyle={top ? styles.line : styles.list}
          >
            {topics.map((item) => (
              <Item
                key={item.id}
                conversation={conversation}
                topic={item}
                active={item.id === current.id}
                top={top}
                onPlace={(box) => {
                  boxes.current[item.id] = box
                  if (item.id === current.id) show(box)
                }}
                onHold={() => setHeld(item.id)}
              />
            ))}
            {canWrite && (
              <Press onPress={() => setAdding(true)} style={top ? styles.flat : styles.item}>
                <Icon name="plus" size={top ? 18 : 22} color={muted} />
                <Txt size={top ? 14 : 11} weight={600} tone="muted" style={styles.name}>
                  {t('topic.new')}
                </Txt>
              </Press>
            )}
          </ScrollView>
        </SideScroll>
      </Capsule>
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
