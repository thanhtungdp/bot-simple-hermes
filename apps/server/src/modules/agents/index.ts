import { getInstructions, setInstructions } from './operations/bot-instructions'
import { getModel, setModel } from './operations/bot-model'
import { getVoice, setUpVoice, setVoice } from './operations/bot-voice'
import { connectMachine } from './operations/connect-machine'
import { connectServer } from './operations/connect-server'
import { createAgent } from './operations/create-agent'
import { decide } from './operations/decide'
import { draftAgents } from './operations/draft-agents'
import { listActiveRuns } from './operations/list-active-runs'
import { listAgentUsers } from './operations/list-agent-users'
import { listAgents } from './operations/list-agents'
import { listApprovals } from './operations/list-approvals'
import { listProfiles } from './operations/list-profiles'
import { listReviews } from './operations/list-reviews'
import { listRuns } from './operations/list-runs'
import { listServers } from './operations/list-servers'
import { listSkills } from './operations/list-skills'
import { openConversation } from './operations/open-conversation'
import { reconnectServer } from './operations/reconnect-server'
import { retryRun } from './operations/retry-run'
import { reviewFiles } from './operations/review-files'
import { setSkill } from './operations/set-skill'
import { stopRun } from './operations/stop-run'
import { translate } from './operations/translate'
import { updateAgent } from './operations/update-agent'
import { getUsage, listUsage } from './operations/usage'
import { voiceClose } from './operations/voice-close'
import { voiceHear } from './operations/voice-hear'
import { voiceOpen } from './operations/voice-open'
import { voiceSpeak } from './operations/voice-speak'
import { voiceStatus } from './operations/voice-status'

export { explain, screenOf, toolsOf } from './adapters'
export { findApprovers } from './approvals.repo'
export { actForAsker, RUN_CODE } from './asker'
export { findReview } from './reviews.repo'
export { readWithin } from './row-budget'
export { queueRuns } from './runner/queue'
export { createRunner } from './runner/runner'
export { findRun } from './runs.repo'
export const agentOperations = [
  connectServer,
  connectMachine,
  reconnectServer,
  listServers,
  listProfiles,
  draftAgents,
  createAgent,
  getInstructions,
  setInstructions,
  getModel,
  setModel,
  listUsage,
  getUsage,
  updateAgent,
  listAgentUsers,
  listAgents,
  openConversation,
  listRuns,
  listActiveRuns,
  stopRun,
  retryRun,
  decide,
  listApprovals,
  listReviews,
  reviewFiles,
  listSkills,
  setSkill,
  getVoice,
  setVoice,
  setUpVoice,
  translate,
  voiceStatus,
  voiceHear,
  voiceSpeak,
  voiceOpen,
  voiceClose,
]
