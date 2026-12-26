import { connectDataTools, disconnectDataTools, getDataTools } from './operations/data-tools'
import { getBotToken, issueBotToken, listBotChats, revokeBotToken } from './operations/manage-token'
import { openBotChat, postBotMessage } from './operations/post-message'

export { authenticateBot } from './bot-api.repo'
export { describeBotApiPaths } from './openapi'
export { registerBotApi } from './route'
export const botApiOperations = [
  getBotToken,
  issueBotToken,
  revokeBotToken,
  listBotChats,
  getDataTools,
  connectDataTools,
  disconnectDataTools,
  openBotChat,
  postBotMessage,
]
