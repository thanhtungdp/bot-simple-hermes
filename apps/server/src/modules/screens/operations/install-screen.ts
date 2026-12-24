import { Id, OK, Ok, ScreenInstall } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { explain, screenOf } from '../../agents'
import { progressOf, startInstall } from '../installs'

const input = z.object({ id: Id })
const permission = 'agents.manage' as const
const path = '/v1/agents/:id/screen/install'

export const installScreen = defineOperation({
  name: 'screens.install',
  summary: 'Cài phần mềm màn hình trên máy chủ Hermes. Chạy vài phút, xem tiến độ bằng GET',
  kind: 'mutation',
  input,
  output: Ok,
  permission,
  http: { method: 'POST', path },
  handler: async ({ services }, { id }) => {
    const { screen, serverId, endpoint } = await screenOf(services, id)
    await explain(() => startInstall(serverId, endpoint, screen))
    return OK
  },
})

export const installProgress = defineOperation({
  name: 'screens.installProgress',
  summary: 'Việc cài màn hình gần nhất đang tới đâu',
  kind: 'query',
  input,
  output: ScreenInstall,
  permission,
  http: { method: 'GET', path },
  handler: async ({ services }, { id }) => {
    const { serverId, endpoint } = await screenOf(services, id)
    return progressOf(serverId, endpoint)
  },
})
