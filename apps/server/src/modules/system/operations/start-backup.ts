import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { writeTask } from '../state-files'
import { assertIdle } from '../tasks'

export const startBackup = defineOperation({
  name: 'backups.create',
  summary: 'Sao lưu tin nhắn, file và cài đặt ngay bây giờ',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'POST', path: '/v1/backups' },
  handler: async ({ services: { config } }) => {
    await assertIdle(config)
    await writeTask(config, { kind: 'backup', backupId: null, state: 'waiting', error: null })
    return OK
  },
})
