import {
  activeRun,
  api,
  canManageChannel,
  chatTopics,
  runLabel,
  setWorkMode,
  sideOf,
  topicAt,
  topicKey,
} from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppState, View } from 'react-native'
import { useGo } from '../../lib/go'
import { useActivity } from '../../lib/use-activity'
import { useSettled } from '../../lib/use-settled'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { ConversationFace } from '../../ui/faces'
import { Txt } from '../../ui/text'
import { CallButton } from '../call/call-provider'
import { TopicForm } from '../topics/topic-form'
import { TopicMenu } from '../topics/topic-menu'
import { TopicRail } from '../topics/topic-rail'
import { ThreadSwitch } from '../work/thread-switch'
import { useWorkRoom } from '../work/use-work'
import { Header } from './header'
import { RoomFrame } from './room-frame'

type Params = { id: string; topic?: string; at?: string; key?: string }

const useStyles = makeStyles(() => ({
  empty: { alignItems: 'center', gap: 8, maxWidth: 320 },
  center: { textAlign: 'center' },
}))

/**
 * Đang mở và đang nhìn thì mới tính là đã đọc. Dùng `useEffect` chứ không gói `useCallback`:
 * trình biên dịch React tự bỏ bớt điều kiện chạy lại của `useCallback`, nên tin mới tới sẽ bị sót.
 */
function useMarkRead({ id, lastSeq }: Conversation, topicId: string | undefined, unread: number) {
  const engine = useEngine()
  const focused = useIsFocused()
  const settled = useSettled()
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi có tin mới
  useEffect(() => {
    if (!focused || !settled) return
    const mark = () => {
      if (AppState.currentState !== 'active') return
      if (topicId) engine.markTopicRead(id, topicId)
      else engine.markRead(id)
    }
    mark()
    const watch = AppState.addEventListener('change', mark)
    return () => watch.remove()
  }, [engine, id, lastSeq, topicId, unread, focused, settled])
}

function Empty({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { agent, peer, title, id } = conversation
  const loaded = useChat((state) => state.tails[id]?.start)
  const words = agent ? 'chat' : peer ? 'person' : undefined
  if (!loaded) {
    return (
      <Txt tone="muted" style={styles.center}>
        {t('chat.offlineOpen')}
      </Txt>
    )
  }
  return (
    <View style={styles.empty}>
      <ConversationFace conversation={conversation} size={88} />
      <Txt size={18} weight={700} style={styles.center}>
        {words ? t(`${words}.start`, { name: title }) : title}
      </Txt>
      <Txt tone="muted" style={styles.center}>
        {t(`${words ?? 'channel'}.startHint`)}
      </Txt>
    </View>
  )
}

export function ChatScreen() {
  const { id } = useLocalSearchParams<Params>()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  const ready = useChat((state) => state.ready)
  // Kênh vừa bị xóa hoặc mình vừa rời khỏi nó.
  useEffect(() => {
    if (ready && !conversation) router.dismissTo('/')
  }, [ready, conversation])
  return conversation ? <Room conversation={conversation} /> : null
}

function Room({ conversation }: { conversation: Conversation }) {
  const { topic: topicParam, at, key = '' } = useLocalSearchParams<Params>()
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const go = useGo()
  const { wide } = usePanes()
  const [switching, setSwitching] = useState(false)
  const [adding, setAdding] = useState(false)
  /** Thread đang mở bảng tùy chọn. */
  const [heldId, setHeldId] = useState<string>()
  const { id, title, agent, peer, agents, memberCount } = conversation
  const topic = topicAt(conversation, topicParam || null)
  const topicId = topicKey(topic)
  const work = useWorkRoom(conversation, topicId)
  const side = sideOf(conversation, topic)
  const railTopics = work ? [] : chatTopics(conversation)
  const held = conversation.topics.find((item) => item.id === heldId)
  const place = useMemo(() => ({ conversationId: id, threadId: null, topicId }), [id, topicId])
  const jump = useMemo(() => (at ? { seq: Number(at), key } : undefined), [at, key])
  const run = useChat((state) => activeRun(state.runs[id], topic && topicId))
  const activity = useActivity({ conversationId: id, topicId: topic && topicId })
  useMarkRead(conversation, topic?.id, topic?.unread ?? 0)
  useEffect(() => {
    void engine.openPlace(place)
  }, [engine, place])
  // Mở từ thông báo hay kết quả tìm thì danh sách cũng chuyển sang đúng chế độ của nơi này.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy khi đổi nơi đang mở
  useEffect(() => {
    if (side) setWorkMode({ on: side === 'work' })
  }, [side, topic?.id])
  useFocusEffect(useCallback(() => engine.trail.visit(place), [engine, place]))

  const showInfo = () => router.push({ pathname: '/info/[id]', params: { id } })
  const size = t('channel.size', { people: memberCount, bots: agents.length })
  const status = agent ? t(run ? runLabel(run) : 'run.idle') : peer ? t('person.direct') : size
  const name = work && topic ? topic.title : title
  return (
    <>
      <RoomFrame
        conversation={conversation}
        place={place}
        jump={jump}
        locked={
          topic?.closed && !canManageChannel(me, conversation)
            ? t(work ? 'work.closed' : 'topic.closed')
            : undefined
        }
        empty={
          topic ? (
            <Txt tone="muted">{t(work ? 'work.empty' : 'topic.empty')}</Txt>
          ) : (
            <Empty conversation={conversation} />
          )
        }
        header={
          <Header
            title={name}
            detail={name === title ? status : `${title} · ${status}`}
            // Tên thread đã chiếm chỗ, nên chỉ nói bot đang làm gì chứ không nhắc lại tên bot.
            activity={work && run && activity ? t(runLabel(run)) : activity}
            showBack={!wide}
            onPress={work ? () => setSwitching(true) : showInfo}
            picks={work}
            face={<ConversationFace conversation={conversation} run={run} size={36} />}
            actions={
              <>
                <CallButton conversation={conversation} topicId={topicId} />
                {agent ? (
                  // Thông tin bot đã mở được khi bấm vào tên, nên góc này dành cho thread mới hay topic mới.
                  me.permissions.includes('chat.write') && (
                    <IconButton
                      icon="plus"
                      label={t(work ? 'work.newThread' : 'topic.new')}
                      onPress={() => (work ? go.newThread(id) : setAdding(true))}
                    />
                  )
                ) : (
                  <IconButton
                    icon="info"
                    label={t(peer ? 'person.openPanel' : 'channel.openPanel')}
                    onPress={showInfo}
                  />
                )}
              </>
            }
          />
        }
        rail={
          topic &&
          railTopics.length > 0 && (
            <TopicRail conversation={conversation} topics={railTopics} current={topic} />
          )
        }
      />
      {work && switching && (
        <ThreadSwitch
          conversation={conversation}
          topicId={topicId}
          onInfo={showInfo}
          onMore={setHeldId}
          onClose={() => setSwitching(false)}
        />
      )}
      {held && (
        <TopicMenu conversation={conversation} topic={held} onClose={() => setHeldId(undefined)} />
      )}
      {adding && (
        <TopicForm
          conversationId={id}
          prepare={async () => {
            if (conversation.topicsEnabled) return
            await engine.changeConversation(api.setTopics(id, true))
          }}
          onClose={() => setAdding(false)}
          onCreated={(made) => router.setParams({ topic: made.id, at: '', key: '' })}
        />
      )}
    </>
  )
}
