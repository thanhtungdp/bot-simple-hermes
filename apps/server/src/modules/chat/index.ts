import { createConversation } from './operations/create-conversation'
import { listConversations } from './operations/list-conversations'
import { listMessages } from './operations/list-messages'
import { markRead } from './operations/mark-read'
import { sendMessage } from './operations/send-message'

export { appendMessage, assertMember } from './chat.repo'
export { openAgentConversation } from './conversations.repo'
export const chatOperations = [
  createConversation,
  listConversations,
  listMessages,
  sendMessage,
  markRead,
]
