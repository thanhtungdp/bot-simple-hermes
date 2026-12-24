import { getBotToken, issueBotToken, listBotChats, revokeBotToken } from './operations/manage-token'
import { openBotChat, postBotMessage } from './operations/post-message'

export { describeBotApiPaths } from './openapi'
export { registerBotApi } from './route'
export const botApiOperations = [
  getBotToken,
  issueBotToken,
  revokeBotToken,
  listBotChats,
  openBotChat,
  postBotMessage,
]
