import { LegendList } from '@legendapp/list/react-native'
import { api } from '@simple/chat-core'
import { useCallback, useState } from 'react'
import { StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useOpenRoom } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { ActionRow, Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { ConversationRow, ROW_HEIGHT } from './conversation-row'
import { Found } from './found-row'
import { type ListRow, useRows } from './use-rows'

const styles = StyleSheet.create({ empty: { textAlign: 'center', padding: 32 } })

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

/** Danh sách của Nhắn tin: mọi cuộc trò chuyện, mới nhất ở trên. */
export function RoomList({ search }: { search: string }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { bottom } = useSafeAreaInsets()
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
    <>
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
    </>
  )
}
