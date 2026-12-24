import { agentRuns, type agents, type Tx } from '@simple/db'
import { eq, or } from 'drizzle-orm'
import { setAgentReaction } from '../../chat'

type Agent = Pick<typeof agents.$inferSelect, 'id' | 'startReaction' | 'doneReaction'>

/** Bot thả cảm xúc vào tin giao việc ngay khi nhận, để người nhắn biết bot đã thấy. */
export async function reactToStart(tx: Tx, agent: Agent, messageId: string) {
  const emoji = agent.startReaction
  if (emoji) await setAgentReaction(tx, { messageId, agentId: agent.id }, emoji)
}

/**
 * Trả lời xong thì đổi sang cảm xúc báo xong. Lỗi hoặc bị dừng thì gỡ ra. Tính cả những tin đã chen
 * vào lượt này.
 */
export async function reactToEnd(tx: Tx, agent: Agent, runId: string, completed: boolean) {
  const done = agent.doneReaction
  // Chỉ chọn cảm xúc lúc nhận việc thì giữ nguyên nó khi xong.
  if (completed && !done) return
  if (!agent.startReaction && !completed) return
  const runs = await tx
    .select({ messageId: agentRuns.triggerMessageId })
    .from(agentRuns)
    .where(or(eq(agentRuns.id, runId), eq(agentRuns.mergedInto, runId)))
  for (const { messageId } of runs) {
    await setAgentReaction(tx, { messageId, agentId: agent.id }, completed ? done : null)
  }
}
