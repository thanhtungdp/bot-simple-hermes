import { LegendList } from '@legendapp/list/react-native'
import { api } from '@simple/chat-core'
import { previewOf } from '@simple/i18n'
import { router } from 'expo-router'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useGo, useOpenRoom } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { BotFace, PersonFace } from '../../ui/faces'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { ActionRow, Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { UpdateBar } from '../../ui/update-bar'
import { ConversationRow, ROW_HEIGHT } from './conversation-row'
import { SimpleRow } from './simple-row'
import { type ListRow, useRows } from './use-rows'

const useStyles = makeStyles((look) => ({
  pane: { flex: 1, backgroundColor: look.pane },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 6 },
  link: { backgroundColor: look.secondary, paddingVertical: 6, alignItems: 'center' },
  empty: { textAlign: 'center', padding: 32 },
}))

/** Ghim và tắt báo ngay từ danh sách, bằng cách giữ vào một dòng. */
function RoomMenu({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useLocale()
  const engine = useEngine()
  const act = useAct()
  const room = useChat((state) => state.conversations.find((item) => item.id === id))
  if (!room) return null
  const change = (preference: { pinned?: boolean; muted?: boolean }) => {
    onClose()
    void act(() => engine.changeConversation(api.setPreferences(id, preference)))
  }
  const { pinned, muted } = room
  return (
    <Sheet onClose={onClose}>
      <ActionRow
        icon="pin"
        label={t(pinned ? 'room.unpin' : 'room.pin')}
        onPress={() => change({ pinned: !pinned })}
      />
      <ActionRow
        icon={muted ? 'bell' : 'bellOff'}
        label={t(muted ? 'room.unmute' : 'room.mute')}
        onPress={() => change({ muted: !muted })}
      />
    </Sheet>
  )
}

function Found({ row }: { row: Exclude<ListRow, { type: 'room' }> }) {
  const { t } = useLocale()
  const engine = useEngine()
  const go = useGo()
  const act = useAct()
  const roomTitle = useChat((state) =>
    row.type === 'message'
      ? state.conversations.find(({ id }) => id === row.message.conversationId)?.title
      : undefined,
  )
  if (row.type === 'agent') {
    const { id, name, role, color, shape } = row.agent
    return (
      <SimpleRow
        face={<BotFace color={color} shape={shape} mood="sleep" size={50} />}
        title={name}
        detail={role}
        onPress={() => act(async () => go.chat({ conversationId: await engine.openAgent(id) }))}
      />
    )
  }
  if (row.type === 'person') {
    const { id, name, title } = row.person
    return (
      <SimpleRow
        face={<PersonFace id={id} name={name} size={50} />}
        title={name}
        detail={title || t('person.direct')}
        onPress={() => act(async () => go.chat({ conversationId: await engine.openPerson(id) }))}
      />
    )
  }
  const { message } = row
  const { sender } = message
  return (
    <SimpleRow
      face={
        <PersonFace id={sender.kind === 'user' ? sender.id : null} name={sender.name} size={40} />
      }
      title={`${sender.name} · ${roomTitle ?? ''}`}
      detail={previewOf(message, t)}
      onPress={() => go.message(message, message.seq)}
    />
  )
}

export function ListPane() {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const styles = useStyles()
  const { top, bottom, left } = useSafeAreaInsets()
  const search = useChat((state) => state.search)
  const link = useChat((state) => state.link)
  const ready = useChat((state) => state.ready)
  const rows = useRows(search)
  const open = useOpenRoom()
  const [held, setHeld] = useState<string>()
  const renderItem = useCallback(
    ({ item }: { item: ListRow }) =>
      item.type === 'room' ? (
        <ConversationRow id={item.key} open={item.key === open} onHold={setHeld} />
      ) : (
        <Found row={item} />
      ),
    [open],
  )
  return (
    <View style={[styles.pane, { paddingTop: top + 6, paddingLeft: left }]}>
      <View style={styles.head}>
        <Press
          round
          accessibilityLabel={t('settings.title')}
          onPress={() => router.push('/settings')}
        >
          <PersonFace id={me.id} name={me.name} size={36} />
        </Press>
        <Txt size={26} weight={700} style={{ flex: 1 }} accessibilityRole="header">
          {t('nav.chat')}
        </Txt>
        <IconButton icon="plus" label={t('chat.new')} onPress={() => router.push('/new')} />
      </View>
      <SearchBox
        label={t('chat.search')}
        value={search}
        onChange={(text) => engine.setSearch(text)}
      />
      {link === 'offline' && (
        <View style={styles.link} accessibilityLiveRegion="polite">
          <Txt size={13}>{t('network.offline')}</Txt>
        </View>
      )}
      <UpdateBar />
      <LegendList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        getFixedItemSize={(row) => (row.type === 'room' ? ROW_HEIGHT : undefined)}
        estimatedItemSize={ROW_HEIGHT}
        renderItem={renderItem}
        extraData={open}
        recycleItems
        drawDistance={400}
        initialScrollOffset={engine.trail.scrollOf('list')}
        onScroll={({ nativeEvent }) => engine.trail.keepScroll('list', nativeEvent.contentOffset.y)}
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
      {held && <RoomMenu id={held} onClose={() => setHeld(undefined)} />}
    </View>
  )
}
