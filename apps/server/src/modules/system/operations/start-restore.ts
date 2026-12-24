import { BackupId, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { listBackups } from '../backup/backups'
import { writeTask } from '../state-files'
import { assertIdle } from '../tasks'

export const startRestore = defineOperation({
  name: 'backups.restore',
  summary: 'Thay toàn bộ dữ liệu bằng một bản sao lưu. Dữ liệu hiện tại được sao lưu trước',
  kind: 'mutation',
  input: z.object({ id: BackupId }),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'POST', path: '/v1/backups/:id/restore' },
  handler: async ({ services: { config } }, { id }) => {
    await assertIdle(config)
    if (!(await listBackups(config)).some((item) => item.id === id)) throw notFound('bản sao lưu')
    await writeTask(config, { kind: 'restore', backupId: id, state: 'waiting', error: null })
    return OK
  },
})
