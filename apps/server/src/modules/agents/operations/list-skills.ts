import { AgentSkill, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, skillsOf } from '../adapters'

export const listSkills = defineOperation({
  name: 'agents.listSkills',
  summary: 'Các skill mà profile của bot có trên máy chủ, và skill nào đang bật',
  kind: 'query',
  input: z.object({ id: Id }),
  output: z.object({ items: z.array(AgentSkill) }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/skills' },
  handler: async (ctx, { id }) => {
    const { skills, endpoint } = await skillsOf(ctx, id)
    return { items: await explain(() => skills.list(endpoint)) }
  },
})
