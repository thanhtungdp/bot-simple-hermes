import { Agent, AgentAccess, AgentApprover, Id, InlineImage } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { replaceAvatar } from '../../../platform/avatars'
import { notifyConversations } from '../../../platform/live'
import { findPeople } from '../../users'
import { AgentProfileFields } from '../agent-fields'
import { getAgent, replaceAgentUsers, updateAgent as saveAgent } from '../agents.repo'

const MAX_USERS = 1000

export const updateAgent = defineOperation({
  name: 'agents.update',
  summary:
    'Sửa bot: tên, hình, ảnh đại diện, bật tắt, cách nhớ, cách xử lý khi bận, ai được dùng và ai duyệt lệnh',
  kind: 'mutation',
  input: z.object({
    id: Id,
    ...z.object(AgentProfileFields).partial().shape,
    avatar: InlineImage.nullable().optional().describe('Ảnh đại diện, gửi null để về hình khối'),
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
  handler: async (ctx, { id, userIds, avatar, ...change }) => {
    if (userIds) await replaceAgentUsers(ctx.tx, id, userIds)
    const people = await findPeople(ctx.tx)
    await notifyConversations(
      ctx.tx,
      people.map((person) => person.id),
    )
    if (avatar === undefined) return saveAgent(ctx.tx, id, change)
    const { avatar: from } = await getAgent(ctx.tx, id)
    return replaceAvatar(ctx.services.storage, { from, to: avatar }, (saved) =>
      saveAgent(ctx.tx, id, { ...change, avatar: saved }),
    )
  },
})
