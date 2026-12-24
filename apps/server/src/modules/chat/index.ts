import { changeMembers } from './operations/change-members'
import { createConversation } from './operations/create-conversation'
import { listConversations } from './operations/list-conversations'
import { listLinks } from './operations/list-links'
import { listMembers } from './operations/list-members'
import { listMessages } from './operations/list-messages'
import { listReactions } from './operations/list-reactions'
import { listSharedFiles } from './operations/list-shared-files'
import { markRead } from './operations/mark-read'
import { openPerson } from './operations/open-person'
import { react } from './operations/react'
import { renameChannel } from './operations/rename-channel'
import { search } from './operations/search'
import { sendMessage } from './operations/send-message'
import { setMessageTtl } from './operations/set-message-ttl'
import { setPreferences } from './operations/set-preferences'

export { agentsOfChannels, findMembers, mentionPeople } from './channel.repo'
export { appendMessage, toMessages } from './chat.repo'
export { openAgentConversation } from './conversations.repo'
export { eraseExpired } from './expiry'
export { reactionsOf } from './reactions.repo'
export const chatOperations = [
  createConversation,
  openPerson,
  listConversations,
  listMessages,
  sendMessage,
  react,
  listReactions,
  search,
  markRead,
  renameChannel,
  listMembers,
  changeMembers,
  setPreferences,
  setMessageTtl,
  listSharedFiles,
  listLinks,
]
