import { System } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { readSetting } from '../../../platform/settings'
import { slowest } from '../../../platform/speed'
import { VERSION } from '../../../version'
import { checkHealth, diskOf } from '../health'
import { canUpdate, readTask, readUpdate } from '../state-files'

export const getSystem = defineOperation({
  name: 'system.get',
  summary: 'Phiên bản, tình trạng máy chủ và việc bảo trì đang chạy',
  kind: 'query',
  input: z.object({}),
  output: System,
  permission: 'system.manage',
  http: { method: 'GET', path: '/v1/system' },
  handler: async ({ tx, services }) => {
    const { config } = services
    const [latest, settings] = [
      await readSetting(tx, 'latestVersion'),
      await readSetting(tx, 'system'),
    ]
    const [updatable, update, task, health, disk] = await Promise.all([
      canUpdate(config),
      readUpdate(config),
      readTask(config),
      checkHealth(services),
      diskOf(services),
    ])
    return {
      version: VERSION,
      latest,
      publicUrl: config.PUBLIC_URL,
      canUpdate: updatable,
      update,
      task,
      health,
      disk,
      settings,
      speed: slowest(),
    }
  },
})
