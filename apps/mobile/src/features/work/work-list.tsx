import { LegendList } from '@legendapp/list/react-native'
import {
  type BotThread,
  flipBot,
  type WorkBot,
  type WorkRow,
  workMode,
  workRows,
} from '@simple/chat-core'
import { searchKey } from '@simple/i18n'
import { useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useGo, useOpenThread } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { Found, type FoundRow } from '../list/found-row'
import { useMessageSearch } from '../list/use-search'
import { TopicMenu } from '../topics/topic-menu'
import { NewThreadButton } from './new-thread-button'
import { Mark, THREAD_HEIGHT, ThreadRow } from './thread-row'
import { useBots } from './use-work'

const useStyles = makeStyles(() => ({
  waiting: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4 },
  bot: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 6,
    paddingTop: 6,
  },
  fold: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 9,
    paddingRight: 8,
  },
  turned: { transform: [{ rotate: '-90deg' }] },
  name: { flex: 1, minWidth: 0 },
  more: { minHeight: 44, justifyContent: 'center', paddingLeft: 68, paddingRight: 14 },
  empty: { textAlign: 'center', padding: 32 },
}))

function BotRow({ bot, folded }: { bot: WorkBot; folded: boolean }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { muted } = useLook()
  const { agent } = bot
  // Việc chờ mình đã có nhóm riêng ở trên cùng.
  const urgent = bot.threads.find(({ state }) => state !== 'wait')?.state
  return (
    <View style={styles.bot}>
      <Press
        accessibilityLabel={t(folded ? 'work.unfold' : 'work.fold', { name: agent.name })}
        accessibilityState={{ expanded: !folded }}
        onPress={() => flipBot(agent.id)}
        style={styles.fold}
      >
        <View style={folded && styles.turned}>
          <Icon name="chevronDown" size={15} color={muted} />
        </View>
        <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} size={30} />
        <Txt weight={700} numberOfLines={1} style={styles.name}>
          {agent.name}
        </Txt>
        {/* Thu gọn rồi vẫn phải thấy bot nào đang có việc cần để mắt. */}
        {folded && urgent && <Mark state={urgent} />}
      </Press>
      <NewThreadButton bot={bot} label={t('work.newThreadWith', { name: agent.name })} />
    </View>
  )
}

interface Held {
  room: string
  topic: string
}

function Item(props: {
  thread: BotThread
  showBot: boolean
  open: boolean
  onHold: (held: Held) => void
}) {
  const engine = useEngine()
  const go = useGo()
  const { thread, showBot, open } = props
  const { conversation, topic, topicId } = thread
  const { id } = conversation
  return (
    <ThreadRow
      thread={thread}
      showBot={showBot}
      under={!showBot}
      open={open}
      onPressIn={() => void engine.openPlace({ conversationId: id, topicId, threadId: null })}
      onPress={() => {
        if (!open) go.chat({ conversationId: id, topicId })
      }}
      onMore={() => props.onHold({ room: id, topic: topic.id })}
    />
  )
}

/** Mở hay thu phần "Xem thêm" của một bot. */
const flip = (id: string) => (now: string[]) =>
  now.includes(id) ? now.filter((item) => item !== id) : [...now, id]

/** Tìm theo tên bot hoặc tên thread. Trúng tên bot thì giữ cả các thread của nó. */
function useFound(search: string) {
  const bots = useBots()
  return useMemo(() => {
    const key = searchKey(search.trim())
    if (!key) return bots
    const has = (name: string) => searchKey(name).includes(key)
    return bots.flatMap((bot) => {
      if (has(bot.agent.name)) return [bot]
      const threads = bot.threads.filter(({ title }) => has(title))
      return threads.length > 0 ? [{ ...bot, threads }] : []
    })
  }, [bots, search])
}

/** Danh sách của chế độ làm việc: việc chờ mình ở trên cùng, rồi thread nằm dưới từng bot. */
export function WorkList({ search }: { search: string }) {
  const { t } = useLocale()
  const engine = useEngine()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const ready = useChat((state) => state.ready)
  const open = useOpenThread()
  const [opened, setOpened] = useState<string[]>([])
  const folded = useStore(workMode, (mode) => mode.folded)
  const [held, setHeld] = useState<Held>()
  const bots = useFound(search)
  const messages = useMessageSearch(search.trim())
  const rows = useMemo(
    () => [
      // Đang tìm thì mở hết ra để thấy kết quả.
      ...workRows(bots, opened, search.trim() ? [] : folded),
      ...messages.map((message): FoundRow => ({ type: 'message', key: message.id, message })),
    ],
    [bots, opened, folded, search, messages],
  )
  const room = useChat((state) => state.conversations.find(({ id }) => id === held?.room))
  const topic = room?.topics.find(({ id }) => id === held?.topic)
  const renderItem = useCallback(
    ({ item }: { item: WorkRow | FoundRow }) => {
      if (item.type === 'waiting') {
        return (
          <Txt
            size={14}
            weight={700}
            tone="accent"
            accessibilityRole="header"
            style={styles.waiting}
          >
            {`${t('work.wait')} · ${item.count}`}
          </Txt>
        )
      }
      if (item.type === 'bot') return <BotRow bot={item.bot} folded={item.folded} />
      if (item.type === 'more') {
        return (
          <Press onPress={() => setOpened(flip(item.agentId))} style={styles.more}>
            <Txt size={14} tone="muted">
              {item.rest > 0 ? t('work.more', { count: item.rest }) : t('work.less')}
            </Txt>
          </Press>
        )
      }
      if (item.type !== 'thread') return <Found row={item} />
      return (
        <Item
          thread={item.thread}
          showBot={item.showBot}
          open={item.thread.key === open}
          onHold={setHeld}
        />
      )
    },
    [open, styles, t],
  )
  return (
    <>
      <LegendList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        getFixedItemSize={(row) => (row.type === 'thread' ? THREAD_HEIGHT : undefined)}
        estimatedItemSize={THREAD_HEIGHT}
        renderItem={renderItem}
        extraData={open}
        recycleItems
        drawDistance={400}
        initialScrollOffset={engine.trail.scrollOf('work')}
        onScroll={({ nativeEvent }) => engine.trail.keepScroll('work', nativeEvent.contentOffset.y)}
        scrollEventThrottle={64}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: bottom + 12 }}
        ListEmptyComponent={
          ready ? (
            <Txt tone="muted" style={styles.empty}>
              {t(search ? 'chat.noResult' : 'chat.noBots')}
            </Txt>
          ) : null
        }
      />
      {room && topic && (
        <TopicMenu conversation={room} topic={topic} onClose={() => setHeld(undefined)} />
      )}
    </>
  )
}
