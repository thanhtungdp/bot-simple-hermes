import type { LibraryTab } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { useLocalSearchParams } from 'expo-router'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { Screen } from '../../ui/screen'
import { Library } from '../library/library'

/** Mọi người và mọi bot có mặt trong cuộc trò chuyện. */
function useSenders({ id, peer, agents }: Conversation) {
  const me = useMe()
  const members = useChat((state) => state.members[id])
  const people = members ?? (peer ? [me, peer] : [me])
  return [...agents, ...people].map(({ id: value, name: label }) => ({ value, label }))
}

function Storage({ conversation, start }: { conversation: Conversation; start: LibraryTab }) {
  return (
    <Library conversationId={conversation.id} start={start} senders={useSenders(conversation)} />
  )
}

/** Kho lưu trữ: mọi ảnh, file và link của cuộc trò chuyện, tìm và lọc được. */
export function StorageScreen() {
  const { t } = useLocale()
  const { id, tab = 'image' } = useLocalSearchParams<{ id: string; tab?: LibraryTab }>()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  return (
    <Screen title={t('storage.title')} fill>
      {conversation && <Storage conversation={conversation} start={tab} />}
    </Screen>
  )
}
