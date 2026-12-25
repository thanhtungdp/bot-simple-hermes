import { BackupId, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { requestRestore } from '../tasks'

export const startRestore = defineOperation({
  name: 'backups.restore',
  summary: 'Thay toàn bộ dữ liệu bằng một bản sao lưu. Dữ liệu hiện tại được sao lưu trước',
  kind: 'mutation',
  input: z.object({ id: BackupId }),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'POST', path: '/v1/backups/:id/restore' },
  handler: async ({ services: { config } }, { id }) => {
    await requestRestore(config, id)
    return OK
  },
})
