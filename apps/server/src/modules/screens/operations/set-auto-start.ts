import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, screenOf } from '../../agents'

export const setAutoStart = defineOperation({
  name: 'screens.setAutoStart',
  summary: 'Cho bot tự bật màn hình khi cần. Mọi bot dùng chung profile đều đổi theo',
  kind: 'mutation',
  input: z.object({ id: Id, enabled: z.boolean() }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents/:id/screen/auto-start' },
  handler: async ({ services }, { id, enabled }) => {
    const { screen, endpoint } = await screenOf(services, id)
    await explain(() => screen.setAutoStart(endpoint, enabled))
    return OK
  },
})
