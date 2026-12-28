import { botThreads } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { router } from 'expo-router'
import { useMemo } from 'react'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { ActionRow, Sheet } from '../../ui/sheet'
import { ThreadRow } from './thread-row'

/** Bấm tên thread ở đầu khung chat: đổi sang thread khác của cùng bot, hoặc xem thông tin bot. */
export function ThreadSwitch({
  conversation,
  topicId,
  onInfo,
  onMore,
  onClose,
}: {
  conversation: Conversation
  /** Thread đang mở. */
  topicId: string | null
  onInfo: () => void
  /** Mở bảng tùy chọn của một thread. */
  onMore: (topicId: string) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const { id } = conversation
  const runs = useChat((state) => state.runs[id])
  const threads = useMemo(() => botThreads(conversation, runs), [conversation, runs])
  return (
    <Sheet title={t('work.switch')} onClose={onClose}>
      {threads.map((thread) => (
        <ThreadRow
          key={thread.key}
          thread={thread}
          open={thread.topicId === topicId}
          onMore={() => {
            onClose()
            onMore(thread.topic.id)
          }}
          onPress={() => {
            onClose()
            if (thread.topicId !== topicId) {
              router.setParams({ topic: thread.topicId ?? '', at: '', key: '' })
            }
          }}
        />
      ))}
      <ActionRow
        icon="info"
        label={t('chat.openPanel')}
        onPress={() => {
          onClose()
          onInfo()
        }}
      />
    </Sheet>
  )
}
