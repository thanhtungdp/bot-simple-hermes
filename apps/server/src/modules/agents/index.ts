import { connectServer } from './operations/connect-server'
import { createAgent } from './operations/create-agent'
import { decide } from './operations/decide'
import { listActiveRuns } from './operations/list-active-runs'
import { listAgents } from './operations/list-agents'
import { listProfiles } from './operations/list-profiles'
import { listRuns } from './operations/list-runs'
import { listServers } from './operations/list-servers'
import { openConversation } from './operations/open-conversation'
import { reconnectServer } from './operations/reconnect-server'
import { retryRun } from './operations/retry-run'
import { stopRun } from './operations/stop-run'

export { queueRuns } from './runner/queue'
export { createRunner } from './runner/runner'
export { findRun } from './runs.repo'
export const agentOperations = [
  connectServer,
  reconnectServer,
  listServers,
  listProfiles,
  createAgent,
  listAgents,
  openConversation,
  listRuns,
  listActiveRuns,
  stopRun,
  retryRun,
  decide,
]
