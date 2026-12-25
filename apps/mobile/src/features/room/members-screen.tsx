import { LegendList } from '@legendapp/list/react-native'
import type { Conversation } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { Screen } from '../../ui/screen'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'
import { useMembers } from './members'

const ROW = 60

function Everyone({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const { bottom } = useSafeAreaInsets()
  const { all = [], row } = useMembers(conversation)
  const [search, setSearch] = useState('')
  const key = searchKey(search.trim())
  const shown = key ? all.filter(({ name }) => searchKey(name).includes(key)) : all
  return (
    <>
      <SearchBox label={t('channel.find')} value={search} onChange={setSearch} />
      <LegendList
        style={{ flex: 1 }}
        data={shown}
        keyExtractor={({ id }) => id}
        getFixedItemSize={() => ROW}
        recycleItems
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: bottom + 12 }}
        ListEmptyComponent={
          <Txt tone="muted" style={{ padding: 24, textAlign: 'center' }}>
            {t('chat.noResult')}
          </Txt>
        }
        renderItem={({ item }) => (
          <View style={{ height: ROW, justifyContent: 'center' }}>{row(item)}</View>
        )}
      />
    </>
  )
}

/** Toàn bộ thành viên của một kênh đông người. */
export function MembersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useLocale()
  const conversation = useChat((state) => state.conversations.find((room) => room.id === id))
  return (
    <Screen fill title={t('channel.members')}>
      {conversation && <Everyone conversation={conversation} />}
    </Screen>
  )
}
