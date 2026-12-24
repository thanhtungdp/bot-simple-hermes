import type { Conversation } from '@simple/contracts'
import { BoardSection } from './board-section'
import { OptionSections } from './option-sections'
import { SharedSections } from './shared-sections'

/** Phần giống nhau giữa bảng thông tin kênh và bảng thông tin bot. */
export function RoomSections({ conversation }: { conversation: Conversation }) {
  return (
    <>
      <BoardSection conversationId={conversation.id} />
      <SharedSections conversationId={conversation.id} />
      <OptionSections conversation={conversation} />
    </>
  )
}
