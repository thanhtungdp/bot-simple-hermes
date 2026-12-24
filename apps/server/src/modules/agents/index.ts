import { connectServer } from './operations/connect-server'
import { createAgent } from './operations/create-agent'
import { decide } from './operations/decide'
import { listAgents } from './operations/list-agents'
import { listRuns } from './operations/list-runs'
import { listServers } from './operations/list-servers'
import { openConversation } from './operations/open-conversation'
import { retryRun } from './operations/retry-run'
import { stopRun } from './operations/stop-run'

export { queueRuns } from './runner/queue'
export { createRunner } from './runner/runner'
export { findRun } from './runs.repo'
export const agentOperations = [
  connectServer,
  listServers,
  createAgent,
  listAgents,
  openConversation,
  listRuns,
  stopRun,
  retryRun,
  decide,
]
