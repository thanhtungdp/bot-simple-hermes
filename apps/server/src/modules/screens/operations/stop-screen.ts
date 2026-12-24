import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, screenOf } from '../../agents'

export const stopScreen = defineOperation({
  name: 'screens.stop',
  summary: 'Tắt màn hình của bot, kể cả khi có người đang điều khiển',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents/:id/screen/stop' },
  handler: async ({ services }, { id }) => {
    const { screen, endpoint } = await screenOf(services, id)
    await explain(() => screen.stop(endpoint))
    return OK
  },
})
