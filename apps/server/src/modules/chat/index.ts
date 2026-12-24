import { changeMembers } from './operations/change-members'
import { createConversation } from './operations/create-conversation'
import { listConversations } from './operations/list-conversations'
import { listMembers } from './operations/list-members'
import { listMessages } from './operations/list-messages'
import { markRead } from './operations/mark-read'
import { renameChannel } from './operations/rename-channel'
import { sendMessage } from './operations/send-message'

export { agentsOfChannels } from './channel.repo'
export { appendMessage } from './chat.repo'
export { openAgentConversation } from './conversations.repo'
export const chatOperations = [
  createConversation,
  listConversations,
  listMessages,
  sendMessage,
  markRead,
  renameChannel,
  listMembers,
  changeMembers,
]
