import { Id, ScreenStatus } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, screenOf } from '../../agents'

export const screenStatus = defineOperation({
  name: 'screens.status',
  summary: 'Màn hình máy tính của bot đã cài và đang bật chưa',
  kind: 'query',
  input: z.object({ id: Id }),
  output: ScreenStatus,
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/screen' },
  handler: async ({ services }, { id }) => {
    const { screen, endpoint } = await screenOf(services, id)
    return explain(() => screen.status(endpoint))
  },
})
