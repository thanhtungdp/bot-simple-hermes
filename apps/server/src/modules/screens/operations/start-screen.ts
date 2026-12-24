import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, screenOf } from '../../agents'

export const startScreen = defineOperation({
  name: 'screens.start',
  summary: 'Bật màn hình của bot',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents/:id/screen/start' },
  handler: async ({ services }, { id }) => {
    const { screen, endpoint } = await screenOf(services, id)
    await explain(() => screen.start(endpoint))
    return OK
  },
})
