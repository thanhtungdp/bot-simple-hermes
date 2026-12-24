import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, skillsOf } from '../adapters'

export const setSkill = defineOperation({
  name: 'agents.setSkill',
  summary: 'Bật hoặc tắt một skill của bot. Mọi bot dùng chung profile đều đổi theo',
  kind: 'mutation',
  input: z.object({ id: Id, name: z.string().min(1).max(200), enabled: z.boolean() }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents/:id/skills' },
  handler: async (ctx, { id, name, enabled }) => {
    const { skills, endpoint } = await skillsOf(ctx, id)
    await explain(() => skills.set(endpoint, name, enabled))
    return OK
  },
})
