import { Agent, AgentAccess, AgentApprover, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { findPeople } from '../../users'
import { AgentProfileFields } from '../agent-fields'
import { replaceAgentUsers, updateAgent as saveAgent } from '../agents.repo'

const MAX_USERS = 1000

export const updateAgent = defineOperation({
  name: 'agents.update',
  summary:
    'Sửa bot: tên, hình, bật tắt, cách nhớ, cách xử lý khi bận, ai được dùng và ai duyệt lệnh',
  kind: 'mutation',
  input: z.object({
    id: Id,
    ...z.object(AgentProfileFields).partial().shape,
    enabled: z.boolean().optional(),
    access: AgentAccess.optional(),
    approver: AgentApprover.optional(),
    userIds: z
      .array(Id)
      .max(MAX_USERS)
      .optional()
      .describe('Thay toàn bộ danh sách người được dùng. Chỉ có tác dụng khi access là restricted'),
  }),
  output: Agent,
  permission: 'agents.manage',
  http: { method: 'PATCH', path: '/v1/agents/:id' },
  handler: async (ctx, { id, userIds, ...change }) => {
    if (userIds) await replaceAgentUsers(ctx.tx, id, userIds)
    const people = await findPeople(ctx.tx)
    await notifyConversations(
      ctx.tx,
      people.map((person) => person.id),
    )
    return saveAgent(ctx.tx, id, change)
  },
})
